'use client';

import { useState } from 'react';
import { useSignUp } from '@clerk/nextjs/legacy';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Card, CardContent, CardFooter, CardHeader, CardTitle, Button, Input } from '@galena-xp/ui';

export default function RegisterPage() {
  const { isLoaded, signUp, setActive } = useSignUp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  
  const [pendingVerification, setPendingVerification] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const router = useRouter();

  // Step 1: Create the user and send email verification
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoaded) return;
    setError('');

    try {
      await signUp.create({
        emailAddress: email,
        password,
        username,
        unsafeMetadata: { phone }, // <--- This securely passes the phone to your webhook
      });

      await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
      setPendingVerification(true);
    } catch (err: any) {
      setError(err.errors?.[0]?.message || 'Registration failed');
    }
  };

  // Step 2: Verify the email code
  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoaded) return;
    setError('');

    try {
      const completeSignUp = await signUp.attemptEmailAddressVerification({ code });
      if (completeSignUp.status === 'complete') {
        await setActive({ session: completeSignUp.createdSessionId });
        router.push('/');
      } else {
        setError('Verification incomplete. Please try again.');
      }
    } catch (err: any) {
      setError(err.errors?.[0]?.message || 'Invalid code');
    }
  };

  // --- Render Verification Screen ---
  if (pendingVerification) {
    return (
      <Card className="w-full border-[hsl(var(--border))] bg-[hsl(var(--background))]/80 backdrop-blur-md shadow-xl">
        <CardHeader className="space-y-1 text-center">
          <CardTitle className="text-fluid-2xl font-bold tracking-tight">Verify your email</CardTitle>
          <p className="text-fluid-sm text-[hsl(var(--muted-foreground))]">
            We sent a code to {email}.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleVerify} className="space-y-4">
            <div>
              <label className="text-fluid-sm font-medium text-[hsl(var(--foreground))]">Verification Code</label>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Enter 6-digit code"
                required
              />
            </div>
            {error && <p className="text-fluid-sm text-[hsl(var(--destructive))]">{error}</p>}
            <Button type="submit" className="w-full min-h-[44px]">Verify & Continue</Button>
          </form>
        </CardContent>
      </Card>
    );
  }

  // --- Render Registration Screen ---
  return (
    <Card className="w-full border-[hsl(var(--border))] bg-[hsl(var(--background))]/80 backdrop-blur-md shadow-xl">
      <CardHeader className="space-y-1 text-center">
        <CardTitle className="text-fluid-2xl font-bold tracking-tight">Create an Account</CardTitle>
        <p className="text-fluid-sm text-[hsl(var(--muted-foreground))]">
          Join the lounge. Play, compete, and unlock offers.
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-fluid-sm font-medium text-[hsl(var(--foreground))]">Username</label>
            <Input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="player_one"
              required
            />
          </div>
          <div>
            <label className="text-fluid-sm font-medium text-[hsl(var(--foreground))]">Email</label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>
          <div>
            <label className="text-fluid-sm font-medium text-[hsl(var(--foreground))]">Phone Number (for M-Pesa)</label>
            <Input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+254 7XX XXX XXX"
              required
            />
          </div>
          <div>
            <label className="text-fluid-sm font-medium text-[hsl(var(--foreground))]">Password</label>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          
          {error && <p className="text-fluid-sm text-[hsl(var(--destructive))]">{error}</p>}
          
          <Button type="submit" className="w-full min-h-[44px]">Sign Up</Button>
          
          <p className="text-fluid-xs text-center text-[hsl(var(--muted-foreground))] mt-4">
            Secured by Clerk
          </p>
        </form>
      </CardContent>
      <CardFooter className="flex justify-center border-t border-[hsl(var(--border))] p-4">
        <p className="text-fluid-sm text-[hsl(var(--muted-foreground))]">
          Already have an account?{' '}
          <Link href="/login" className="text-[hsl(var(--primary))] hover:underline font-medium">
            Log in here
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}
