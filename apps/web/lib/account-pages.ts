export interface AccountPage {
  slug: 'accounts';
  href: string;
  title: string;
  summary: string;
}

export const ACCOUNTS_PAGE: AccountPage = {
  slug: 'accounts',
  href: '/accounts',
  title: 'Accounts',
  summary:
    'Create an account, sign in, manage a managed-player (minor) account, claim it when eligible, and control your data.',
};
