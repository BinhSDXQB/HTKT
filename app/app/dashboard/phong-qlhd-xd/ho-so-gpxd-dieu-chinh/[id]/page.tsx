import { notFound } from 'next/navigation'
import { getHoSoGpxdDc } from '@/app/actions/ho-so-gpxd-dc'
import { FormHoSoGpxd } from '@/components/mau-goc/form-ho-so-gpxd'

export const dynamic = 'force-dynamic'

export default async function SuaHoSoGpxdDcPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const bg = await getHoSoGpxdDc(id)
  if (!bg) notFound()
  return <FormHoSoGpxd banGhi={bg} loai="dc" />
}
