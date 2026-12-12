#!/usr/bin/env python3
"""Run the original-resource restore probes with fresh, case-local outputs.

No historical checkpoints are inputs. Only the coordinator's explicit
report prefix determines generated fixture/checkpoint paths. Do not let
inherited OTT_SCENE or output overrides silently shrink the matrix.
"""
import os
from pathlib import Path
import subprocess
import sys

MODES={
    'normal':('verify-committed-return-playback-296.mjs',()),
    'skip':('verify-committed-return-playback-296.mjs',('--skip-unshown-299',)),
    'matrix':('verify-cross-scene-restore-297.mjs',('--all-fixed',)),
    'native':('verify-cross-scene-restore-297.mjs',('--native',)),
    'mixed':('verify-cross-scene-restore-298.mjs',('--mixed','--native')),
    'finale':('verify-final-restore-298.mjs',('50205','--party')),
    'opening':('verify-original-native-battle-123.mjs',('--continuous','--visual-134','--resumable','--checkpoint-145','--export-local-checkpoint','--post-restore-289')),
}

def invocation(node,mode,game,report,inherited):
    script,flags=MODES[mode]
    p=Path(report).resolve()
    env={k:v for k,v in inherited.items() if not k.upper().startswith('OTT_')}
    if mode=='normal':
        env.update(OTT_RETURN_FIXTURE=str(p)+'.fixture.json',OTT_RETURN_CHECKPOINT=str(p)+'.checkpoint')
    elif mode in ('native','mixed'):
        folder=Path(str(p)+'.checkpoints')
        folder.mkdir(exist_ok=True)
        if folder.is_symlink():raise ValueError('Refusing symlinked checkpoint output folder')
        env['OTT_RESTORE_CHECKPOINT_DIR']=str(folder)
        if mode=='mixed':env['OTT_RESTORE_FIXTURE']=str(p)+'.fixture.json'
    elif mode=='finale':env['OTT_FINAL_CHECKPOINT']=str(p)+'.checkpoint'
    return [node,str(Path(__file__).with_name(script)),game,str(p),*flags],env

if __name__=='__main__':
    if len(sys.argv)!=5:raise SystemExit('Usage: run-restore-contract-301.py NODE MODE GAME REPORT')
    cmd,env=invocation(*sys.argv[1:],os.environ)
    print('Restore probe:',cmd,flush=True)
    sys.exit(subprocess.call(cmd,env=env))
