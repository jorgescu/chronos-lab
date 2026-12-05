import Std

namespace ProofLab

abbrev Job := Nat × Nat

def advance (t n : Nat) : List Job → List Job
  | [] => []
  | j :: js =>
    if t < j.1 then j :: advance t n js
    else if j.2 = 0 then j :: advance t n js
    else (j.1, j.2 - n) :: js

def ticks (t : Nat) : Nat → List Job → List Job
  | 0, js => js
  | n+1, js => ticks (t+1) n (advance t 1 js)

def span (t h : Nat) : List Job → Nat
  | [] => h
  | j :: js =>
    if t < j.1 then min (j.1 - t) (span t h js)
    else if j.2 = 0 then span t h js
    else min h j.2

def jump : Nat → Nat → Nat → List Job → List Job
  | 0, _, _, js => js
  | fuel+1, t, h, js =>
    if h = 0 then js else
      let n := span t h js
      jump fuel (t+n) (h-n) (advance t n js)

def events (t h : Nat) (js : List Job) := jump h t h js

theorem span_bounds (t h : Nat) (js : List Job) (pos : 0 < h) :
    0 < span t h js ∧ span t h js ≤ h := by
  induction js with
  | nil => simp [span, pos]
  | cons j js ih =>
    simp only [span]
    split
    · omega
    · split <;> omega

theorem zero_service (t : Nat) (js : List Job) : advance t 0 js = js := by
  induction js with
  | nil => rfl
  | cons j js ih =>
    cases j
    simp [advance, ih]

theorem extend_slice (t h k : Nat) (js : List Job) (inside : k < span t h js) :
    advance (t+k) 1 (advance t k js) = advance t (k+1) js := by
  induction js with
  | nil => rfl
  | cons j js ih =>
    by_cases future : t < j.1
    · simp only [span, if_pos future] at inside
      have still : t+k < j.1 := by omega
      have tailOK : k < span t h js := by omega
      simp [advance, future, still, ih tailOK]
    · have past : ¬ t+k < j.1 := by omega
      by_cases done : j.2 = 0
      · simp only [span, if_neg future, if_pos done] at inside
        simp [advance, future, past, done, ih inside]
      · simp only [span, if_neg future, if_neg done] at inside
        have live : j.2 - k ≠ 0 := by omega
        have charge : j.2 - k - 1 = j.2 - (k+1) := by omega
        simp [advance, future, past, done, live, charge]

theorem ticks_add (t m n : Nat) (js : List Job) :
    ticks t (m+n) js = ticks (t+m) n (ticks t m js) := by
  induction m generalizing t js with
  | zero => simp [ticks]
  | succ m ih =>
    have shift : t+1+m = t+(m+1) := by omega
    simp only [Nat.succ_add, ticks, ih, shift]

theorem block_exact (t h n : Nat) (js : List Job) (bound : n ≤ span t h js) :
    ticks t n js = advance t n js := by
  induction n with
  | zero => exact (zero_service t js).symm
  | succ k ih =>
    rw [ticks_add t k 1, ih (by omega)]
    exact extend_slice t h k js (by omega)

theorem fuel_exact (fuel t h : Nat) (js : List Job) (enough : h ≤ fuel) :
    jump fuel t h js = ticks t h js := by
  induction fuel generalizing t h js with
  | zero =>
    have : h = 0 := by omega
    simp [this, jump, ticks]
  | succ fuel ih =>
    by_cases empty : h = 0
    · simp [empty, jump, ticks]
    · let n := span t h js
      have bounds : 0 < n ∧ n ≤ h := span_bounds t h js (by omega)
      have splitTime : n + (h-n) = h := by omega
      simp only [jump, if_neg empty]
      change jump fuel (t+n) (h-n) (advance t n js) = ticks t h js
      rw [ih (t+n) (h-n) (advance t n js) (by omega),
          ← block_exact t h n js (Nat.le_refl n), ← ticks_add, splitTime]

theorem prefix_equivalence (t h : Nat) (js : List Job) :
    events t h js = ticks t h js :=
  fuel_exact h t h js (Nat.le_refl h)

def owner (t i : Nat) : List Job → Option Nat
  | [] => none
  | j :: js =>
    if t < j.1 then owner t (i+1) js
    else if j.2 = 0 then owner t (i+1) js else some i

theorem dispatch_trace (t : Nat) (js : List Job) :
    (fun h => owner (t+h) 0 (events t h js)) =
    (fun h => owner (t+h) 0 (ticks t h js)) := by
  funext h
  rw [prefix_equivalence]

def missed (i : Nat) (js : List Job) : Bool :=
  match js[i]? with
  | some j => decide (0 < j.2)
  | none => false

theorem deadline_agreement (d i : Nat) (js : List Job) :
    missed i (events 0 d js) = missed i (ticks 0 d js) := by
  rw [prefix_equivalence]

def demand : List Job → Nat
  | [] => 0
  | j :: js => j.2 + demand js

def busy (t : Nat) : List Job → Nat
  | [] => 0
  | j :: js =>
    if t < j.1 then busy t js
    else if j.2 = 0 then busy t js else 1

theorem unit_charge (t : Nat) (js : List Job) :
    demand (advance t 1 js) + busy t js = demand js := by
  induction js with
  | nil => rfl
  | cons j js ih =>
    by_cases f : t < j.1
    · simp only [advance, busy, demand, if_pos f]
      omega
    · by_cases z : j.2 = 0
      · simp only [advance, busy, demand, if_neg f, if_pos z]
        omega
      · simp only [advance, busy, demand, if_neg f, if_neg z]
        omega

def usage (t : Nat) : Nat → List Job → Nat
  | 0, _ => 0
  | h+1, js => busy t js + usage (t+1) h (advance t 1 js)

theorem budget_balance (t h : Nat) (js : List Job) :
    demand (events t h js) + usage t h js = demand js := by
  rw [prefix_equivalence]
  induction h generalizing t js with
  | zero => simp [ticks, usage]
  | succ h ih =>
    have step := unit_charge t js
    have rest := ih (t+1) (advance t 1 js)
    simp only [ticks, usage]
    omega

theorem skip_release_fails :
    advance 0 2 [(1,1),(0,2)] ≠ ticks 0 2 [(1,1),(0,2)] := by
  decide

def unwind : List Nat → List Nat
  | [] => []
  | x :: xs => unwind xs ++ [x]

def collect : List Nat → List Nat → List Nat
  | [], acc => acc
  | x :: xs, acc => collect xs (x :: acc)

theorem suffix_law (xs acc : List Nat) :
    collect xs acc = unwind xs ++ acc := by
  induction xs generalizing acc with
  | nil => rfl
  | cons x xs ih => simp [collect, unwind, ih, List.append_assoc]

theorem replay_order (xs : List Nat) :
    collect xs [] = unwind xs := by
  simp [suffix_law]

end ProofLab
