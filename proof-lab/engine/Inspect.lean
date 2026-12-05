import Lean
import Model
open Lean Elab Command

run_cmd do
  let env ← getEnv
  for (name, info) in env.constants.toList do
    if name.toString.startsWith "ProofLab." then
      let terms := info.type :: (info.value? true).toList
      let deps := terms.flatMap (fun term => term.getUsedConstants.toList)
      let names := (deps.map (fun dep => dep.toString)).filter
        (fun s => s.startsWith "ProofLab.")
      liftIO <| IO.println (String.intercalate " " (name.toString :: names))
