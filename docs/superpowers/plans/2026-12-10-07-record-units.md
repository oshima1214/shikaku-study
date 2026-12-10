# 記録の画面で進んだ単元を記録する Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 勉強の記録を保存するときに、選んだ単元の状態を一緒に進める。

**Architecture:** RPC `advance_cert_units` が「下げない」更新を1文で行う。`saveStudyLog` が新しい記録の insert のあとに呼ぶ。`RecordSheet` は資格ごとの単元を受け取り、たためる選択欄を出す。

**Tech Stack:** Next.js 16, Supabase, Vitest

**Spec:** `docs/superpowers/specs/2026-12-10-record-units-design.md`

## Global Constraints
- 状態は 1 読んだ / 2 問題を解いた / 3 復習済み から選ぶ（0 には進めない）。今より下げない
- 選べる単元は 200 まで。本人の資格の単元だけが変わる（RLS）
- 記録を直すときは欄を出さない

## Review Focus
1. 復習済みの単元を「読んだ」で記録 → 復習済みのまま（Task 1）
2. ほかの資格・ほかの生徒の単元 id を混ぜる → その単元は変わらない（Task 1）
3. 単元を選ばずに記録 → これまでどおり記録だけ保存され、RPC は呼ばれない（Task 2 の検証）
4. 記録の保存後に単元の更新が失敗 → 記録は残り、画面は閉じて知らせる（Task 3）
5. 資格を選び直す → 選んだ単元は空に戻る（Task 3）

---

### Task 1: RPC `advance_cert_units`
**Files:** Create `supabase/migrations/0008_advance_cert_units.sql`; Modify `src/lib/supabase/types.ts`; Test `tests/db/cert_units.test.ts`
**Produces:** `advance_cert_units(p_cert uuid, p_ids uuid[], p_status smallint) returns int`（変わった件数）。security invoker。`p_status` が 1〜3 でなければ例外 `'状態を選んでください'`。`update cert_units set status = p_status where certification_id = p_cert and id = any(p_ids) and status < p_status`
- [ ] テスト: 未着手・読んだ・復習済みの3単元を 2 で進める → 2, 2, 3 で戻り値 2
- [ ] テスト: ほかの資格の単元 id とほかの生徒の単元 id を混ぜても、それらは変わらない
- [ ] テスト: p_status 0 と 4 は例外
- [ ] 失敗を確かめる → 実装 → `npm run test:db` 全部 PASS → commit

### Task 2: 入力の確かめと保存
**Files:** Modify `src/lib/validation.ts`, `src/lib/validation.test.ts`, `src/app/(student)/progress/actions.ts`
**Produces:** `validateUnitAdvance(input: { unit_ids: string; unit_status: string }): { ok: true; value: { ids: string[]; status: 1 | 2 | 3 } | null } | { ok: false; error: string }`（`unit_ids` はカンマ区切り。空なら value null）
- [ ] テスト: `''` → ok null。`'a,b'` と `'1'` → ids ['a','b'], status 1。重複は1つにする。status `'0'`・`'4'` → `'どこまで進んだかを選んでください'`。201件 → `'単元は200までです'`
- [ ] 失敗を確かめる → 実装 → `npm test` PASS
- [ ] `saveStudyLog`: 確かめは記録の insert の前に行う。新しい記録（id なし）で value があれば、insert のあと RPC。失敗したら `{ ok: true, warning: '記録は保存しましたが、単元の状態を変えられませんでした' }`（`ActionResult` の ok 側に任意の `warning?: string` を足す）。成功時は `/progress/units/{certId}` も revalidate
- [ ] typecheck → commit

### Task 3: 記録の画面
**Files:** Modify `src/lib/views/student.ts`（`certs[].units: { id: string; section: string | null; title: string; status: number }[]`、position 順）, `src/lib/views/student.test.ts`, `src/components/ProgressView.tsx`, `src/components/progress/RecordSheet.tsx`
- [ ] テスト（student.test.ts）: certs[].units にその資格の単元だけが position 順で入る
- [ ] 失敗を確かめる → 実装 → PASS
- [ ] RecordSheet: prop `certs` の要素に `units` を足す。新しい記録で、選んだ資格に単元があれば、メモの上に「進んだ単元を選ぶ（任意）」ボタン。開くと「どこまで」（読んだ／問題を解いた／復習済み、初期値 読んだ）と、区分ごとの単元のチェック（今の状態の印つき、`groupUnitsBySection` を使う）。選んだ数をボタンに出す。資格を変えたら選択を空にする。`warning` が返ったら onDone にその文を渡す
- [ ] `npm run typecheck && npm run lint && npm test && npm run test:db && npm run build` → commit
