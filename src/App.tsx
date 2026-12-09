import Navbar from "@/components/navbar";
import HomePage from "@/pages/home";

export default function App() {
  return (
    <>
      <a
        href="#main-content"
        className="fixed -top-20 left-5 z-30 rounded-lg bg-card px-4 py-2 font-medium focus:top-2"
      >
        Skip to dashboard
      </a>
      <Navbar />
      <HomePage />
    </>
  );
}
