// Checks the AI on this computer without opening the pages: npm run gemini-test
// Needs GEMINI_API_KEY=... in a file named .env in the repository folder (never uploaded: see .gitignore).
// Sends the invented Shah Alam fire post, compared with the computer's default 3 outlets, and prints the result.
import { compare } from '../backend/ai.js';
import { judge } from '../backend/api.js';
import { DEF_CFG, SRC } from '../frontend/lib/logic.js';

if (!process.env.GEMINI_API_KEY) { console.log('No GEMINI_API_KEY: put GEMINI_API_KEY=... in a .env file in this folder.'); process.exit(1); }
const sel = DEF_CFG.desktop.sel, text = 'Factory fire at an industrial park in Shah Alam this morning. 12 people injured, according to early reports. Please avoid the area 🙏';
try {
  const t0 = Date.now(), { model, answer } = await compare({ text, lang: 'en', sel });
  const v = judge(answer, sel, DEF_CFG.desktop.thr / 100);
  console.log('Model:', model, '·', Date.now() - t0, 'ms\nClaim:', v.claim, '\nStatus:', v.status, '\n' + v.text);
  for (const s of v.sources) console.log(' -', SRC[s.src].name + ':', s.state, s.similarity ?? '', s.says);
} catch (e) { console.log('The AI call failed:', e.message); process.exitCode = 1; }
