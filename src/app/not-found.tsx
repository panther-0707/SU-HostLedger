import { Logo } from "@/components/logo";
import { LinkButton } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-5 text-center">
      <Logo />
      <div>
        <h1 className="text-3xl font-bold">We can&apos;t find that page</h1>
        <p className="mt-2 text-muted">It may have been deleted, or the link may be wrong.</p>
      </div>
      <div className="flex gap-3">
        <LinkButton href="/dashboard">Go to your dashboard</LinkButton>
        <LinkButton href="/" variant="secondary">
          Home page
        </LinkButton>
      </div>
    </div>
  );
}
