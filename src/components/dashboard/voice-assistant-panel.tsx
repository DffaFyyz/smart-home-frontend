import { Mic } from "lucide-react";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";

export function VoiceAssistantPanel() {
  return (
    <section
      id="voice-assistant"
      tabIndex={-1}
      aria-labelledby="voice-heading"
      className="dashboard-section"
    >
      <Card className="border-l-2 border-l-primary">
        <div className="flex items-start gap-3">
          <div className="grid size-11 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
            <Mic aria-hidden="true" size={22} />
          </div>
          <div>
            <SectionHeading
              id="voice-heading"
              title="Voice Assistant"
              description="Powered by Faster-Whisper"
            />
          </div>
        </div>
        <p className="mt-4 rounded-lg bg-background px-4 py-4 text-sm text-muted-foreground">
          Live transcription is coming soon.
        </p>
      </Card>
    </section>
  );
}
