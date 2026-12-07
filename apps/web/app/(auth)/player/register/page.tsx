'use client';

import { SignUp } from '@clerk/nextjs';
import { useTheme } from '@galena-xp/ui';

export default function PlayerRegisterPage() {
  const { colors } = useTheme();
  return (
    <div className="w-full flex justify-center">
      <SignUp
        path="/player/register"
        routing="path"
        signInUrl="/player/login"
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
