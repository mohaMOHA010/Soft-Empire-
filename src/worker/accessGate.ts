import { ACCESS_GATE, type AccessGateSection } from '../config/access';
import { type AuthD1Env, authenticateD1Session, jsonResp } from './authD1';

export async function gateCheck(
  section: AccessGateSection,
  request: Request,
  env?: AuthD1Env
): Promise<Response | null> {
  if (!ACCESS_GATE[section]) {
    return null;
  }
  const session = await authenticateD1Session(request, env);
  if (!session) {
    return jsonResp({ error: 'auth_required' }, 401);
  }
  return null;
}
