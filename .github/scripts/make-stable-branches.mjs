#!/usr/bin/env node
// Builds one orphan, install-ready branch per package:
//   baileys-stable, baileys-core-stable, libsignal-stable, protococktail-stable
//
// Each branch contains the packed package at the repository root, so consumers
// can install it directly:
//   bun add github:<owner>/<repo>#baileys-stable
//
// Internal workspace dependencies are rewritten from `workspace:^` to the
// matching -stable branch, because the workspace protocol does not resolve
// outside a workspace.
//
// Set DRY_RUN=1 to pack and rewrite without creating or pushing branches.

import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const repo = process.env.GITHUB_REPOSITORY || 'rizurinn/Baileys'
const dryRun = process.env.DRY_RUN === '1'
const sha = process.env.GITHUB_SHA || 'local'

const packages = [
	{ name: 'baileys', dir: 'packages/baileys', branch: 'baileys-stable' },
	{ name: '@whiskeysockets/baileys-core', dir: 'packages/core', branch: 'baileys-core-stable' },
	{ name: 'libsignal', dir: 'packages/libsignal', branch: 'libsignal-stable' },
	{ name: 'protococktail', dir: 'packages/proto', branch: 'protococktail-stable' }
]

const stableBranchFor = {
	protococktail: 'protococktail-stable',
	'@whiskeysockets/baileys-core': 'baileys-core-stable',
	libsignal: 'libsignal-stable'
}

const run = (cwd, command, args, options = {}) => {
	execFileSync(command, args, { cwd, stdio: 'inherit', ...options })
}

for (const pkg of packages) {
	const packDir = mkdtempSync(join(tmpdir(), 'stable-pack-'))
	const stageDir = mkdtempSync(join(tmpdir(), 'stable-stage-'))

	try {
		run(join(repoRoot, pkg.dir), 'bun', ['pm', 'pack', '--quiet', '--destination', packDir])
		const tarball = readdirSync(packDir).find(file => file.endsWith('.tgz'))
		if (!tarball) {
			throw new Error(`bun pm pack produced no tarball for ${pkg.name}`)
		}
		run(stageDir, 'tar', ['-xzf', join(packDir, tarball), '--strip-components=1'])

		const manifestPath = join(stageDir, 'package.json')
		const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))

		const rewritten = []
		for (const field of ['dependencies', 'optionalDependencies', 'peerDependencies']) {
			const deps = manifest[field]
			if (!deps) {
				continue
			}
			for (const [dep, spec] of Object.entries(deps)) {
				// bun pm pack resolves workspace:^ to a registry version. Point internal
				// dependencies back at this fork's -stable branches so the installed
				// package matches the code it was built from.
				const branch = stableBranchFor[dep]
				if (!branch) {
					continue
				}
				if (
					typeof spec !== 'string' ||
					(!spec.startsWith('workspace:') && !/^\d/.test(spec) && !spec.startsWith('^') && !spec.startsWith('~'))
				) {
					continue
				}
				deps[dep] = `github:${repo}#${branch}`
				rewritten.push(`${dep} -> ${deps[dep]}`)
			}
		}
		if (rewritten.length) {
			console.log(`[stable] ${pkg.name}: ${rewritten.join(', ')}`)
		}

		// A prepare script would run on git installs and try to rebuild the package.
		if (manifest.scripts?.prepare) {
			delete manifest.scripts.prepare
		}
		writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)

		console.log(`[stable] ${pkg.name}: ${tarball} -> ${pkg.branch}`)
		if (dryRun) {
			console.log(`[stable] dry run, not pushing ${pkg.branch}`)
			continue
		}

		const worktree = mkdtempSync(join(tmpdir(), 'stable-worktree-'))
		try {
			run(repoRoot, 'git', ['worktree', 'add', '--detach', worktree, 'HEAD'])
			run(worktree, 'git', ['checkout', '--orphan', pkg.branch])
			run(worktree, 'git', ['rm', '-rf', '.'])
			cpSync(stageDir, worktree, { recursive: true })
			run(worktree, 'git', ['add', '-A'])
			run(worktree, 'git', [
				'-c',
				'user.name=github-actions[bot]',
				'-c',
				'user.email=41898282+github-actions[bot]@users.noreply.github.com',
				'commit',
				'-m',
				`build(${pkg.name}): ${sha}`
			])
			run(worktree, 'git', ['push', '--force', 'origin', `HEAD:refs/heads/${pkg.branch}`])
		} finally {
			run(repoRoot, 'git', ['worktree', 'remove', '--force', worktree], { stdio: 'ignore' })
			rmSync(worktree, { recursive: true, force: true })
		}
	} finally {
		rmSync(packDir, { recursive: true, force: true })
		rmSync(stageDir, { recursive: true, force: true })
	}
}

console.log(`[stable] done${dryRun ? ' (dry run)' : ''}: ${packages.map(pkg => pkg.branch).join(', ')}`)
