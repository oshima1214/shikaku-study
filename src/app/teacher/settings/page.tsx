import { redirect } from 'next/navigation';
import { DeleteAccountButton, DisplayNameForm } from '@/app/(student)/settings/forms';
import { SignOutButton } from '@/components/SignOutButton';
import { LargeTitle } from '@/components/ui/LargeTitle';
import { ListGroup } from '@/components/ui/ListGroup';
import { UnsavedChangesProvider } from '@/components/unsaved/UnsavedChanges';
import { getCurrentProfile } from '@/lib/supabase/server';

// 先生の設定。表示名とアカウントだけ（資格・目標・通知・クラスへの参加は先生にはない）
export default async function TeacherSettingsPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login');
  return (
    <UnsavedChangesProvider>
      <main className="mx-auto flex w-full max-w-xl flex-col gap-6">
        <LargeTitle title="設定" />
        <DisplayNameForm initial={profile.display_name} />
        <ListGroup
          title="アカウント"
          footer="ほかの先生がいない、終了していないクラスがあると消せません。先にクラスを終了してください。"
        >
          <SignOutButton variant="row" />
          <DeleteAccountButton confirmMessage="担当のクラスから外れ、元に戻せません（チャットの書き込みは名前つきで残ります）。アカウントを消しますか？" />
        </ListGroup>
      </main>
    </UnsavedChangesProvider>
  );
}
