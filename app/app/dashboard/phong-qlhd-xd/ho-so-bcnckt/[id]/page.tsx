import { notFound } from 'next/navigation'
import { getHoSoBcnckt } from '@/app/actions/ho-so-bcnckt'
import { FormHoSoBcnckt } from '@/components/mau-goc/form-ho-so-bcnckt'

export const dynamic = 'force-dynamic'

export default async function SuaHoSoBcncktPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const bg = await getHoSoBcnckt(id)
  if (!bg) notFound()
  return <FormHoSoBcnckt banGhi={bg} />
}
