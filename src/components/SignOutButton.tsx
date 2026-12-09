import { signOut } from '@/lib/auth/actions';

export function SignOutButton() {
  return (
    <form action={signOut}>
      <button type="submit" className="rounded border border-gray-300 px-3 py-1 text-sm">
        ログアウト
      </button>
    </form>
  );
}
