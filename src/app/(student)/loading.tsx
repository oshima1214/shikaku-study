import { PageSkeleton } from '@/components/ui/Skeleton';

// タブを押したらすぐにこの仮の画面に切り替え、データが届いたら本物に差し替える
export default function Loading() {
  return <PageSkeleton />;
}
