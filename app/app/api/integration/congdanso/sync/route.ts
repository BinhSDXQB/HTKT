import { NextResponse } from 'next/server'
import { xacThucApi } from '@/lib/auth'
import { getIntegrationConfig, syncToHTKT } from '@/lib/congdanso-client'

export async function POST() {
  const xt = await xacThucApi('integration/congdanso/sync')
  if (xt.phanHoi) return xt.phanHoi
  const user = xt.user
  if (user.role?.name !== 'admin') return NextResponse.json({ error: 'Chỉ quản trị viên mới được đồng bộ tích hợp' }, { status: 403 })

  const cfg = await getIntegrationConfig()
  if (!cfg.enabled) return NextResponse.json({ error: 'Tích hợp chưa được bật' }, { status: 400 })
  if (!cfg.clientId || !cfg.clientSecret) {
    return NextResponse.json({ error: 'Chưa cấu hình Client ID / Secret' }, { status: 400 })
  }

  try {
    const result = await syncToHTKT(cfg, user.id)
    return NextResponse.json({ success: true, ...result })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}
