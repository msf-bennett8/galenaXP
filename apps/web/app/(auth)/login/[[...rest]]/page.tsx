'use client';

import { useState } from 'react';
import { useSignIn } from '@clerk/nextjs/legacy';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Card, CardContent, CardFooter, CardHeader, CardTitle, Button, Input } from '@galena-xp/ui';

export default function LoginPage() {
  const { isLoaded, signIn, setActive } = useSignIn();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoaded) return;
    setError('');

    try {
      const result = await signIn.create({
        identifier: email,
        password,
      });

      if (result.status === 'complete') {
        await setActive({ session: result.createdSessionId });
        router.push('/');
      } else {
        setError('Login requires additional steps. Please check your email.');
      }
    } catch (err: any) {
      setError(err.errors?.[0]?.message || 'Invalid email or password.');
    }
  };

  return (
    <Card className="w-full border-[hsl(var(--border))] bg-[hsl(var(--background))]/80 backdrop-blur-md shadow-xl">
      <CardHeader className="space-y-1 text-center">
        <CardTitle className="text-fluid-2xl font-bold tracking-tight">Welcome Back</CardTitle>
        <p className="text-fluid-sm text-[hsl(var(--muted-foreground))]">
          Log in with your data you entered during registration.
        </p>
      </CardHeader>
      
      <CardContent className="space-y-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-fluid-sm font-medium text-[hsl(var(--foreground))]">Email address or username</label>
            <Input
              type="text"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter email or username"
              required
            />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label className="text-fluid-sm font-medium text-[hsl(var(--foreground))]">Password</label>
              <Link href="/forgot-password" className="text-fluid-xs text-[hsl(var(--primary))] hover:underline">
                Forgot password?
              </Link>
            </div>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          
          {error && <p className="text-fluid-sm text-[hsl(var(--destructive))]">{error}</p>}
          
          <Button type="submit" className="w-full min-h-[44px]">Continue</Button>
          
          <p className="text-fluid-xs text-center text-[hsl(var(--muted-foreground))] mt-4">
            Secured by Clerk
          </p>
        </form>
      </CardContent>
      
      <CardFooter className="flex justify-center border-t border-[hsl(var(--border))] p-4">
        <p className="text-fluid-sm text-[hsl(var(--muted-foreground))]">
          Don't have an account?{' '}
          <Link href="/register" className="text-[hsl(var(--primary))] hover:underline font-medium">
            Register here
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}
