import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardContent, CardFooter, Button } from '@galena-xp/ui';

export default function NotFound() {
  return (
    <div className="min-h-dvh flex items-center justify-center bg-[var(--bgPrimary)] text-[var(--textPrimary)] p-6">
      <Card className="w-full max-w-lg bg-[var(--bgSecondary)] border-[var(--border)]">
        <CardHeader>
          <CardTitle className="text-pos-display font-bold">404</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-pos-body text-[var(--textSecondary)]">
            The page you are looking for does not exist or has been moved.
          </p>
        </CardContent>
        <CardFooter>
          <Link href="/ledger" className="w-full">
            <Button variant="primary" size="lg" className="w-full">
              Back to Ledger
            </Button>
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}
