import { NextResponse } from 'next/server'
import { xacThucApi } from '@/lib/auth'
import { saveIntegrationConfig } from '@/lib/congdanso-client'
import { revalidatePath } from 'next/cache'

export async function POST(req: Request) {
  const xt = await xacThucApi('integration/congdanso/save')
  if (xt.phanHoi) return xt.phanHoi
  const user = xt.user
  if (user.role?.name !== 'admin') return NextResponse.json({ error: 'Chỉ quản trị viên mới được cấu hình tích hợp' }, { status: 403 })

  const body = await req.json()
  await saveIntegrationConfig({
    enabled:       body.enabled,
    apiUrl:        body.apiUrl,
    clientId:      body.clientId,
    clientSecret:  body.clientSecret,
    tokenEndpoint: body.tokenEndpoint,
    syncEndpoint:  body.syncEndpoint,
    domainFilter:  Array.isArray(body.domainFilter) ? body.domainFilter : [],
    syncIntervalH: body.syncIntervalH,
  })

  revalidatePath('/dashboard/cai-dat/tich-hop')
  return NextResponse.json({ ok: true })
}
