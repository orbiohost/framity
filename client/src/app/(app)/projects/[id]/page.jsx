import { ProjectPage } from '@/features/campaigns/ProjectPage';

export const metadata = { title: 'Project' };

export default async function Page({ params }) {
  const { id } = await params;
  return <ProjectPage key={id} id={id} />;
}
