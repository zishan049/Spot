import crypto from 'node:crypto';
import fs from 'node:fs';
import { buildGitHubReleaseBody } from '../src/utils/releaseNotesFormat.mjs';

const versionTag = process.env.SPOT_RELEASE_VERSION || '';
const rawNotes = process.env.SPOT_RELEASE_NOTES || '';
const outputPath = process.env.SPOT_RELEASE_BODY_FILE || '';
const writeGithubOutput = process.env.SPOT_WRITE_GITHUB_OUTPUT === 'true';

const body = buildGitHubReleaseBody(versionTag, rawNotes);

if (writeGithubOutput && process.env.GITHUB_OUTPUT) {
  const delimiter = `SPOT_NOTES_${crypto.randomBytes(12).toString('hex')}`;
  fs.appendFileSync(
    process.env.GITHUB_OUTPUT,
    `body<<${delimiter}\n${body}\n${delimiter}\n`,
    'utf8'
  );
} else if (outputPath) {
  fs.writeFileSync(outputPath, body, 'utf8');
} else {
  process.stdout.write(body);
}
