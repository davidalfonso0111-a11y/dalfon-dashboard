import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4">
      <div className="text-center">
        <p className="text-[26px] font-semibold [font-stretch:92%]">Deze pagina bestaat niet.</p>
        <Link href="/" className="mt-4 inline-block text-accent-soft underline underline-offset-4">
          Naar Vandaag
        </Link>
      </div>
    </main>
  );
}
