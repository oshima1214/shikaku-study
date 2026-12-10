import { notFound } from 'next/navigation';
import { UnitsView } from '@/components/coverage/UnitsView';
import { createServerSupabase } from '@/lib/supabase/server';

export default async function UnitsPage({ params }: { params: Promise<{ certId: string }> }) {
  const { certId } = await params;
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  const [{ data: cert }, { data: units }] = await Promise.all([
    // 本人の資格だけ（先生はこの画面には来ないが、念のため student_id でも絞る）
    supabase
      .from('certifications')
      .select('id, name')
      .eq('id', certId)
      .eq('student_id', auth.user?.id ?? '')
      .maybeSingle(),
    supabase
      .from('cert_units')
      .select('id, student_id, certification_id, section, title, status, position, created_at, updated_at')
      .eq('certification_id', certId)
      .order('position'),
  ]);
  if (!cert) notFound();
  return (
    <main className="pt-2">
      <UnitsView cert={cert} units={units ?? []} readOnly={false} backHref="/progress" backLabel="進捗" />
    </main>
  );
}
