import { notFound } from 'next/navigation'
import { getHoSoGpxd } from '@/app/actions/ho-so-gpxd'
import { FormHoSoGpxd } from '@/components/mau-goc/form-ho-so-gpxd'

export const dynamic = 'force-dynamic'

export default async function SuaHoSoGpxdPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const bg = await getHoSoGpxd(id)
  if (!bg) notFound()
  return <FormHoSoGpxd banGhi={bg} />
}
