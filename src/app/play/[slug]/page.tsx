import PlayRoom from '@/components/studio/PlayRoom';

export default async function PlaySlugPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <PlayRoom slug={slug} />;
}
