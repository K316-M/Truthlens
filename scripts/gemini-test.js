// Test only (branch backendtest): the same Gemini key test, on this computer.
// Put GEMINI_API_KEY=... in a file named .env in the repository folder (it is never uploaded: see .gitignore), then:
//   npm run gemini-test
import { geminiTest } from '../backend-test/gemini.js';

const out = await geminiTest();
console.log(JSON.stringify(out, null, 2));
process.exitCode = out.ok ? 0 : 1;
