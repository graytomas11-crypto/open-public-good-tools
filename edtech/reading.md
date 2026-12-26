# Sources for the learning library

These links are for adult review. The offline activities, fictional accounts, worked examples and trial data are original. The library contains no third-party documents or recordings. Nothing outside the app is needed for a lesson.

## Science

- NASA Science explains wavelengths, visible light and the use of spectra to identify elements in [Visible Light](https://science.nasa.gov/ems/09_visiblelight/) and [Spectroscopy 101, Light and Matter](https://science.nasa.gov/mission/webb/science-overview/science-explainers/spectroscopy-101-light-and-matter/). The numbered detector lines in the exercise are invented.
- NASA’s [Electromagnetic Spectrum](https://imagine.gsfc.nasa.gov/science/toolbox/emspectrum2.html) gives the photon energy and vacuum wavelength relations used to construct the pulse examples.

## Technology

- The National Q-12 Education Partnership’s [QISE K–12 Framework](https://q12education.org/learning-materials/learning-materials-framework) connects quantum information with computing and science learning.
- IBM Quantum Learning’s [Bits, gates, and circuits](https://quantum.cloud.ibm.com/learning/en/courses/utility-scale-quantum-computing/bits-gates-and-circuits) covers the ideal Hadamard gate and measurement. The final paper activity uses only real amplitudes. General qubits can have complex amplitudes.

## Worldviews

- The American Academy of Religion’s [K–12 teaching guidelines](https://aarweb.org/common/Uploaded%20files/Publications%20and%20News/Guides%20and%20Best%20Practices/AARK-12CurriculumGuidelinesPDF.pdf) inform the lessons’ nondevotional approach to traditions, historical change and internal diversity.
- Harvard’s Pluralism Project provides introductions to [Buddhist history](https://pluralism.org/the-path-of-awakening), [Theravada traditions](https://pluralism.org/theravada-buddhism), [Sikh origins and community](https://pluralism.org/the-word-of-god) and [Hindu diversity](https://pluralism.org/hinduism-0).
- The same project provides historical context for [Jewish roots in ancient Israel](https://pluralism.org/israel), [Jesus and his teachings](https://pluralism.org/life-and-teachings-of-jesus), [early Christianity](https://pluralism.org/birth-of-the-church) and [Muhammad and early Islam](https://pluralism.org/muhammad-the-messenger-of-god).
- [What is humanism?](https://humanists.international/what-is-humanism/) gives Humanists International’s account of its own outlook. It does not represent every nonreligious worldview. None of the fictional speakers is a spokesperson for a whole group.

## Arts

The [National Core Arts Standards](https://www.nationalartsstandards.org/) informed the progression through creating, interpreting, responding and revising. The library does not claim formal standards alignment.

# Can a measurement change the result?

## Sources for the adult guide

This is an original, offline mathematical simulation. These optional references explain the model and the gate notation. No external scripts, examples, datasets, hardware or accounts are required.

- [IBM Quantum Learning · Quantum information, single systems](https://quantum.cloud.ibm.com/learning/en/courses/basics-of-quantum-information/single-systems/quantum-information) covers standard-basis measurements, probabilities from amplitudes, Pauli Z and the Hadamard operation.
- [IBM Quantum Learning · Superposition with Qiskit](https://quantum.cloud.ibm.com/learning/en/modules/quantum-mechanics/superposition-with-qiskit) illustrates relative phase, repeated Hadamards and interference.
- [IBM Quantum Learning · Bits, gates and circuits](https://quantum.cloud.ibm.com/learning/en/courses/utility-scale-quantum-computing/bits-gates-and-circuits) introduces the circuit notation and single-qubit gates for further study.

## What the experiment tests

Each of 32 independent trials prepares one qubit in state 0 and applies H. Only the middle step varies. A final H precedes measurement in the 0/1 basis. The three predictions below refer to exact model probabilities. Samples can fluctuate.

| Middle step | Chance of final 0 | Chance of final 1 | Why |
| --- | ---: | ---: | --- |
| Leave it alone | 100% | 0% | Two applications of H restore the input. |
| Measure in the 0/1 basis | 50% | 50% | For each possible middle reading the final H gives an equal split. |
| Flip the sign with Z | 0% | 100% | Reversing the relative sign changes which amplitudes cancel. |

Ask the learner to explain why the observed counts in a single batch might deviate from an even split. A perfectly even batch can also occur. The human act of looking at data is irrelevant. The detector interaction changes which alternatives can interfere.

## Further investigation

If the initial state changes to 1, the unchanged circuit returns 1, the measured circuit still gives equal chances, and the phase flip returns 0. Ask for the amplitude pairs that justify these predictions. This calculation uses only real amplitudes. General qubit states can have complex amplitudes. The simulation omits environmental noise, imperfect gates and readout errors.
