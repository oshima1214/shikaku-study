import { notFound } from 'next/navigation';
import { UnitsView } from '@/components/coverage/UnitsView';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';

export default async function TeacherUnitsPage({ params }: { params: Promise<{ id: string; certId: string }> }) {
  const { id, certId } = await params;
  const supabase = await createServerSupabase();

  // 自分のクラスの生徒かどうか確かめる（RPC は自分のクラスの分しか返さない）
  const me = await getCurrentProfile();
  const { data: links } = await supabase.from('class_teachers').select('class_id').eq('teacher_id', me?.id ?? '');
  const lists = await Promise.all((links ?? []).map((l) => supabase.rpc('get_class_students', { p_class: l.class_id })));
  const student = lists.flatMap((r) => r.data ?? []).find((s) => s.id === id);
  if (!student) notFound();

  const [{ data: cert }, { data: units }] = await Promise.all([
    supabase.from('certifications').select('id, name').eq('id', certId).eq('student_id', id).maybeSingle(),
    supabase
      .from('cert_units')
      .select('id, student_id, certification_id, section, title, status, position, created_at, updated_at')
      .eq('certification_id', certId)
      .eq('student_id', id)
      .order('position'),
  ]);
  if (!cert) notFound();
  return (
    <main className="mx-auto w-full max-w-xl">
      <UnitsView
        cert={cert}
        units={units ?? []}
        readOnly
        backHref={`/teacher/students/${id}`}
        backLabel={student.display_name}
      />
    </main>
  );
}
