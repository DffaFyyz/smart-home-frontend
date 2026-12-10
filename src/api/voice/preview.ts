import type { getMonitoringSocket } from "@/config/socket";
import type { VoiceServerEvents, VoiceSession } from "@/types/voice";

type MonitoringSocket = NonNullable<ReturnType<typeof getMonitoringSocket>>;
export type PreviewStatus = "connecting" | "listening" | "unavailable";

const ackTimeoutMs = 1_000;
const stopTimeoutMs = 4_000;
const maxQueuedChunks = 5;
const maxPcmBytes = 320_000;

// Validate the UUID returned by the local Express implementation.
const isSessionId = (id: unknown): id is string =>
  typeof id === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);

export function startVoicePreview(
  socket: MonitoringSocket,
  onPartial: (text: string | null) => void,
  onStatus: (status: PreviewStatus) => void,
  onClose: () => void,
) {
  const connectionId = socket.id;
  const queue: ArrayBuffer[] = [];
  let session: VoiceSession | undefined;
  let nextSequence = 0;
  let latestPartial = -1;
  let bytes = 0;
  let sending: Promise<void> | undefined;
  let finishing = false;
  let closed = false;

  function send<T>(emit: () => Promise<T>) {
    if (!socket.connected || socket.id !== connectionId) {
      return Promise.reject(new Error("Voice socket disconnected"));
    }
    // Engine.IO can queue writes on the current transport (including polling).
    // Remove any packet Socket.IO buffers for a future connection, e.g. at ping expiry.
    const buffered = socket.sendBuffer.length;
    const reply = emit();
    if (socket.sendBuffer.length > buffered) socket.sendBuffer.splice(buffered, 1);
    return reply;
  }

  function cancelSession(ref: VoiceSession) {
    void send(() => socket.timeout(ackTimeoutMs).emitWithAck("voice:cancel", ref)).catch(() => {});
  }

  function close(cancel: boolean) {
    if (closed) return;
    closed = true;
    socket.off("voice:partial", partial);
    socket.off("voice:error", voiceError);
    socket.off("disconnect", disconnected);
    queue.length = 0;
    if (cancel && session) cancelSession(session);
    session = undefined;
    onClose();
  }

  function abandon(sendCancel: boolean) {
    if (closed) return;
    close(sendCancel);
    if (!finishing) {
      onPartial(null);
      onStatus("unavailable");
    }
  }

  function disconnected() {
    abandon(false);
  }

  const partial: VoiceServerEvents["voice:partial"] = (event) => {
    if (finishing || !session || event?.sessionId !== session.sessionId ||
        event.isFinal !== false || typeof event.transcription !== "string" ||
        !Number.isSafeInteger(event.sequence) || event.sequence <= latestPartial ||
        event.sequence >= nextSequence) return;
    latestPartial = event.sequence;
    onPartial(event.transcription);
    onStatus("listening");
  };

  const voiceError: VoiceServerEvents["voice:error"] = (event) => {
    if (!session || event?.sessionId !== session.sessionId ||
        !Number.isInteger(event.statusCode) || typeof event.msg !== "string" ||
        typeof event.terminal !== "boolean") return;
    if (event.terminal) abandon(false);
    else if (!finishing) onStatus("unavailable");
  };

  async function sendChunks() {
    while (session && queue.length) {
      const ref = session;
      const sequence = nextSequence;
      const pcm = queue.shift()!;
      const ack = await send(() => socket.timeout(ackTimeoutMs)
        .emitWithAck("voice:chunk", { ...ref, sequence, pcm }));
      if (closed) return;
      if (ack?.ok !== true || ack.sessionId !== ref.sessionId || ack.sequence !== sequence) {
        throw new Error("Invalid voice chunk acknowledgement");
      }
      nextSequence++;
    }
  }

  function pump() {
    if (!session || sending || !queue.length) return;
    sending = sendChunks().catch(() => abandon(true)).finally(() => { sending = undefined; });
  }

  socket.on("voice:partial", partial);
  socket.on("voice:error", voiceError);
  socket.on("disconnect", disconnected);
  onStatus("connecting");
  const starting = send(() => socket.timeout(ackTimeoutMs)
    .emitWithAck("voice:start", { format: "pcm_s16le_16000_mono" }))
    .then((ack) => {
      if (ack?.ok !== true || !isSessionId(ack.sessionId)) {
        abandon(false);
        return;
      }
      const ref = { sessionId: ack.sessionId };
      if (closed) {
        cancelSession(ref);
        return;
      }
      session = ref;
      if (!finishing) onStatus("listening");
      pump();
    })
    .catch(() => abandon(false));

  return {
    enqueue(pcm: ArrayBuffer) {
      if (closed) return;
      if (!pcm.byteLength || pcm.byteLength % 2 || pcm.byteLength > 16_000 ||
          bytes + pcm.byteLength > maxPcmBytes || queue.length >= maxQueuedChunks) {
        abandon(true);
        return;
      }
      bytes += pcm.byteLength;
      queue.push(pcm);
      pump();
    },
    stopListening() {
      finishing = true;
    },
    async finish() {
      let timer: number | undefined;
      try {
        await Promise.race([
          starting.then(() => sending),
          new Promise<void>((_, reject) => {
            timer = window.setTimeout(() => reject(new Error("Voice flush timed out")), 1_500);
          }),
        ]);
        if (!session) return;
        const ref = session;
        const ack = await send(() => socket.timeout(stopTimeoutMs).emitWithAck("voice:stop", ref));
        if (ack?.ok !== true || ack.sessionId !== ref.sessionId ||
            !["drained", "busy", "uncertain"].includes(ack.drain)) {
          close(true);
          return;
        }
        // Every valid drain outcome hands off to REST once. Busy and uncertain
        // may still return a final 409/503/504; REST owns inference admission.
        close(false);
      } catch {
        close(true);
      } finally {
        window.clearTimeout(timer);
      }
    },
    cancel() {
      close(true);
    },
    captureFailed() {
      abandon(true);
    },
  };
}
