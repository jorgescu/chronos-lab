import Model
open ProofLab

def jobs : List Nat → List Job
  | r :: b :: tail => (r,b) :: jobs tail
  | _ => []

def report (xs : List Nat) : String :=
  String.intercalate "," (xs.map toString)

def query (nums : List Nat) : String :=
  match nums with
  | 0 :: h :: raw =>
    let js := jobs raw
    let a := ticks 0 h js
    let b := events 0 h js
    if a != b then "conflict"
    else report ((owner h 0 b).getD js.length :: b.map Prod.snd)
  | 1 :: xs =>
    let a := collect xs []
    if a != unwind xs then "conflict" else report (a.length :: a)
  | _ => "error"

def corpus (kind n i : Nat) : List Job :=
  if kind = 0 then [(n/3+i%3, n/4+1), (0,n+i%5)]
  else (List.range n).map (fun r => (r,1+i%2))

@[noinline] def workload (kind n i : Nat) (fast : Bool) : List Nat :=
  if kind = 2 then
    let xs := (List.range n).map (fun x => x+i)
    if fast then collect xs [] else unwind xs
  else
    let js := corpus kind n i
    let out := if fast then events 0 n js else ticks 0 n js
    out.map Prod.snd

def trial (kind n loops : Nat) (fast : Bool) : IO (Nat × Nat) := do
  let start ← IO.monoNanosNow
  let mut checksum := 0
  for i in [:loops] do
    let xs := workload kind n i fast
    checksum := checksum + xs.foldl (· + ·) 0
  let stop ← IO.monoNanosNow
  return (stop-start, checksum)

def benchmark : IO Unit := do
  for (kind, sizes, loops) in ([(0,[64,512,4096],1024), (1,[16,64,128],128),
                                  (2,[32,128,512],64)] : List (Nat × List Nat × Nat)) do
    for n in sizes do
      for i in [:loops] do
        if workload kind n i true != workload kind n i false then
          throw (IO.userError "benchmark mismatch")
      for rep in [:11] do
        let flip := rep % 2 == 1
        let a ← trial kind n loops flip
        let b ← trial kind n loops (!flip)
        if a.2 != b.2 then throw (IO.userError "checksum mismatch")
        let refNs := if flip then b.1 else a.1
        let optNs := if flip then a.1 else b.1
        if rep >= 2 then
          IO.println (report [kind,n,loops,rep-2,refNs,optNs,a.2])

def main (args : List String) : IO Unit := do
  if args == ["bench"] then benchmark else
    let input ← IO.getStdin
    repeat
      let line ← input.getLine
      if line.isEmpty then break
      let nums := ((line.replace "\n" "").splitOn ",").map String.toNat!
      IO.println (query nums)
