import { LoginButton } from './LoginButton';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 p-6">
      <h1 className="text-2xl font-bold">資格学習</h1>
      <p className="text-sm text-gray-600">Microsoft アカウントでログインします。</p>
      <LoginButton />
      {error && (
        <div role="alert" className="break-words rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          <p className="font-semibold">ログインできませんでした。</p>
          <p className="mt-1">理由: {error.slice(0, 300)}</p>
        </div>
      )}
    </main>
  );
}
