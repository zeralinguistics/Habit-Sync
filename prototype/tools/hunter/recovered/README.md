# The rigged 3D hunter workshop (recovered, not used by the app)

On 24 Dec 2026 a session started a fully rigged, sculpted hunter (MakeHuman CC0 base mesh, armour from signed distance fields in numpy, marching cubes,
a 23-bone rig, a WebGL2 renderer meant to run in a worker). It stopped at its plan limit before anything was committed. These files are what could be read back
from its transcript: `build.py.txt` and `sculpt-mh-rig-shot.txt` are full copies of build.py, sculpt.py, mh.py, rig.py and shot.js as they stood at 11:06 UTC;
the two `*-edit-*` files are its last edits (the shader edit had failed with a GLSL error: `'--' : l-value required (can't modify an input "vR")`, an input
variable decremented in the fragment shader; copy it to a local before changing it). engine.js, gl0.js, cloth.js and model.js were not recoverable.
Sources it used: https://github.com/makehumancommunity/makehuman (CC0 assets) and https://github.com/una-dinosauria/cmu-mocap (CMU motion capture; "The data
used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217."). Neither is in this repository.
What the app uses instead since 0.18 is the breathing front view of `tools/brand/build-idle.js`.
