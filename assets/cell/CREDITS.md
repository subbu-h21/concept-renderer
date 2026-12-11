# Real scientific data used in the cell scenes

| file | what it is | source | licence |
|---|---|---|---|
| `hela.glb`, `hela_vesicles.json` | A human (HeLa) cell imaged in 3D by FIB-SEM, dataset `jrc_hela-2`: nucleus, ER, mitochondria, Golgi, microtubules, endosomes, vesicles, outer membrane | OpenOrganelle / COSEM, HHMI Janelia Research Campus (https://openorganelle.janelia.org); Heinrich et al., *Nature* 599, 141–146 (2021) | CC BY 4.0 |
| `motor.glb` | Bacterial flagellar motor | RCSB Protein Data Bank entries 7CGO, 8UMD, 6YKM | CC0 |
| `neuron.json` | A human cortical pyramidal neuron, `Fig1b_140312-1rm6_pyr`, Tamas archive | NeuroMorpho.Org (https://neuromorpho.org) | CC BY 4.0 |

CC BY 4.0 asks for credit wherever these are shown publicly: keep this file with the assets and show the credit when demoing or publishing.

Changes made: one cell cut out of the HeLa volume, smoothed, thinned out for the browser, given a closed skin that follows the scanned membrane, soft shadows baked in. Protein structures drawn as smooth surfaces. Neuron branches simplified and drawn thicker.

How they were made: `tools/cellmesh/` (fetch.mjs → prepare_*.py → Blender build_hela.py / to_glb.py).

HeLa cells come from Henrietta Lacks, whose tumour cells were taken in 1951 without her knowledge. They are the most used human cells in science. It is a cancer cell line, so details (its size, its chromosomes) differ from a healthy cell.
