import { notFound } from 'next/navigation'
import { getHoSoBcktkt } from '@/app/actions/ho-so-bcktkt'
import { FormHoSoBcktkt } from '@/components/mau-goc/form-ho-so-bcktkt'

export const dynamic = 'force-dynamic'

export default async function SuaHoSoBcktktPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const bg = await getHoSoBcktkt(id)
  if (!bg) notFound()
  return <FormHoSoBcktkt banGhi={bg} />
}
