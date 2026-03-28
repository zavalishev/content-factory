import { execSync } from 'child_process'
import { existsSync, copyFileSync } from 'fs'
import { resolve } from 'path'

const root = resolve(import.meta.dirname, '..')
const run = (cmd) => execSync(cmd, { cwd: root, stdio: 'inherit' })

console.log('\n==> Content Editor — setup\n')

// 1. Create .env if missing
const envPath = resolve(root, '.env')
if (!existsSync(envPath)) {
  copyFileSync(resolve(root, '.env.example'), envPath)
  console.log('Created .env from .env.example')
  console.log('  Edit .env to change password and session secret\n')
} else {
  console.log('.env already exists\n')
}

// 2. Generate Prisma client + create database
console.log('==> Setting up database...\n')
run('npx prisma generate')
run('npx prisma db push --skip-generate')

// 3. Seed
console.log('\n==> Seeding defaults...\n')
run('node prisma/seed.mjs')

console.log('\n==> Setup complete!\n')
