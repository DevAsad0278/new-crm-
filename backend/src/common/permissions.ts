/** Port of the frontend `hasPermission` (supports "*" and "module.*" wildcards). */
export function hasPermission(permissions: string[] | undefined | null, permission: string): boolean {
  if (!permissions) return false;
  if (permissions.includes('*') || permissions.includes(permission)) return true;
  const [prefix] = permission.split('.');
  return !!prefix && permissions.includes(`${prefix}.*`);
}
export function hasAnyPermission(permissions: string[] | undefined | null, wanted: string[]): boolean {
  return wanted.length === 0 || wanted.some((p) => hasPermission(permissions, p));
}
export function isEntitlementUsable(status?: string): boolean {
  return status === 'active' || status === 'trialing' || status === 'past_due';
}
