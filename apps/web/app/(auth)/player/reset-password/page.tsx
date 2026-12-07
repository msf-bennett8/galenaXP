'use client';

import { SignIn } from '@clerk/nextjs';
import { useTheme } from '@galena-xp/ui';

export default function PlayerResetPasswordPage() {
  const { colors } = useTheme();
  return (
    <div className="w-full flex justify-center">
      <SignIn
        path="/player/reset-password"
        routing="path"
        signUpUrl="/player/register"
        fallbackRedirectUrl="/leaderboard"
        appearance={{
          variables: {
            colorPrimary: colors.accentPrimary,
            colorBackground: colors.bgSecondary,
            colorText: colors.textPrimary,
            colorTextSecondary: colors.textSecondary,
            colorInputBackground: colors.bgTertiary,
            colorInputText: colors.textPrimary,
            colorDanger: colors.danger,
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
            borderRadius: '0',
          },
        }}
      />
    </div>
  );
}
