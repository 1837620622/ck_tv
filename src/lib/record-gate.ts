import { isAdultSource } from '@/lib/yellow';

// 播放记录和收藏的 key 形如 source+id。成人源的条目一律不展示、不写入、不删除（18+ 栏目已删除）。
export function isGatedKey(key: string): boolean {
  return isAdultSource({ key: key.split('+')[0] });
}

// 18+ 栏目已删除，所有访客都按「门控关闭」处理。
export async function gateClosedFor(_request?: Request): Promise<boolean> {
  return true;
}
