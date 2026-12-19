import { ShieldCheck, Mail } from 'lucide-react';

export function SafeguardingContactCard({ email }: { email: string }) {
  return (
    <section
      aria-labelledby="safeguarding-report"
      className="mt-10 rounded-2xl border border-primary/30 bg-primary/5 p-6"
    >
      <h2
        id="safeguarding-report"
        className="flex items-center gap-2 font-display text-fluid-lg font-bold text-foreground"
      >
        <ShieldCheck className="h-5 w-5 text-primary" aria-hidden />
        Report a safeguarding concern
      </h2>
      <p className="mt-2 text-fluid-sm leading-relaxed text-muted-foreground">
        If you are worried about the safety or wellbeing of a child using Galena XP, tell us. You can
        speak to any staff member in person, or email the safeguarding contact below. Reports are
        handled confidentially and reviewed by an Admin or Superadmin who was not involved in the incident.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <a
          href={`mailto:${email}?subject=Safeguarding%20concern`}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Mail className="h-4 w-4" aria-hidden />
          Email safeguarding
        </a>
        <a
          href={`mailto:${email}`}
          className="inline-flex min-h-[44px] items-center rounded-md border border-border px-5 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {email}
        </a>
      </div>
    </section>
  );
}
