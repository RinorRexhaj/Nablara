# SOURCES.md

Where the facts in the labs' words come from. What a lab says about its own simulation comes from its solver, and
`numbers.test.ts` and the tests in `packages/sim` check it. This page is for the rest: dates, sizes and what people have
measured in the real world.

**Add a row when a lab states a new fact.** If no source can be found, leave the fact out.

All links were found on 2026-12-26 by web search. For most of them only the part that the search shows was read, not the
whole page. Before the first public release, somebody should open each one.

| Lab | What it uses | Source |
| --- | --- | --- |
| lab 1, from the ground | Electrons rain down after Earth's magnet has let go of energy that it stored, and waves in its field speed them up | [NASA](https://science.nasa.gov/sun/auroras/), [US Department of Energy](https://www.energy.gov/science/fes/articles/source-aurora-borealis-electrons-surfing-alfven-waves) |
|  | Oxygen waits about 0.7 to 0.8 s before it shines green, and about 100 s for red. Nitrogen makes the purple lower edge | [National Park Service](https://www.nps.gov/articles/-articles-aps-v8-i1-c9.htm), [Handbook of Geophysics, 1985](https://www.ngdc.noaa.gov/stp/space-weather/online-publications/miscellaneous/afrl_publications/handbook_1985/Chptr12.pdf) |
|  | Folds are about 20 km long, and move at up to 5 km/s | [Nowada and others](https://arxiv.org/abs/2205.00244) |
|  | The waving isn't wind: the place where the electrons come down moves | [Scientific American, summary](https://www.osti.gov/biblio/6485913) |
|  | The lights can be seen from 1,000 km away | [NOAA](https://www.spaceweather.gov/content/tips-viewing-aurora) |
| `aurora` (its solver) | The air from 60 to 600 km up: the US Standard Atmosphere of 1976 | [Tables](https://www.pdas.com/bigtables.html), [constants](https://github.com/nollety/ussa1976) |
|  | How deep electrons get, for the test: Fang and others, 2010 | [doi 10.1029/2010GL045406](https://doi.org/10.1029/2010GL045406), its numbers seen in [pyeppaurora](https://github.com/st-bender/pyeppaurora) |
|  | How much blue, green and red light a given energy makes: Steele and McEwen, 1990 | [Summary](https://earthref.org/ERR/31865) |
|  | How fast nitrogen hands its energy to oxygen, and how fast bumps put out the light | [Annales Geophysicae, 1999](https://angeo.copernicus.org/articles/17/913/1999/angeo-17-913-1999.pdf), [table for red](https://academic.oup.com/view-large/395591189), [measured at 115 K](https://arxiv.org/abs/2508.04807), [nitrogen's 2 s](https://srd.nist.gov/jpcrdreprint/1.555546.pdf) |
| `compass` | Earth's magnet last turned round almost 800,000 years ago | [Brunhes–Matuyama reversal](https://en.wikipedia.org/wiki/Brunhes%E2%80%93Matuyama_reversal) |
| `generator` | No rotor can take more than 59% of the wind's energy; good ones reach about 45% | [Betz's law](https://en.wikipedia.org/wiki/Betz%27s_law) |
| | Homes in the EU use about 3,600 kilowatt hours of electricity a year, each on average. So the 100 kilowatts of one lit window are about 240 homes | [ODYSSEE-MURE](https://www.odyssee-mure.eu/publications/efficiency-by-sector/households/electricity-consumption-dwelling.html) |
| `plane` | Between cloud and ground lie 10 to 100 million volts. The lab takes 60 | [Vaisala](https://docs.vaisala.com/r/M211786EN-B/en-US/GUID-C18A8373-9837-4CEE-8C51-4585F2B6A964/GUID-0429C01C-B526-41E2-92BD-AC3DDC641407) |
| | Lightning feels its way down at 200,000 miles an hour, about 90 km a second. So it needs about 17 thousandths of a second from this cloud to the ground (worked out) | [US National Weather Service](https://www.weather.gov/safety/lightning-science-initiation-stepped-leader) |
| | Planes made of plastic have metal in their skin | [Smithsonian](https://www.smithsonianmag.com/air-space-magazine/how-things-work-lightning-protection-161993347/) |
| `gyroscope` | The space station turned 180 degrees without fuel on 3 March 2007 | [NASA](https://ntrs.nasa.gov/citations/20080012664) |
| `freekick` | On good grass a ball that falls 2 m bounces 0.6 to 1 m high, and one that rolls down a ramp goes 4 to 10 m | [FIFA](https://digitalhub.fifa.com/m/58aa765dd3e85f26/original/FIFA-natural-pitch-rating-system_EN.pdf) |
| | How fast the ball leaves the grass: 56 to 76% of the speed before | [University of Tennessee](https://trace.tennessee.edu/utk_gradthes/11814) |
| `pendulum` | A wire of 67 metres in Paris, 1851 | [APS News](https://aps.org/apsnews/2007/02/foucault-earth-rotates) |
| `wing` | A wing of 525 m², four engines, up to 397 tonnes | [Boeing](https://www.boeing.com/content/dam/boeing/boeingdotcom/commercial/airports/acaps/747-400_Rev_F.pdf) |
| `ship` | The largest ships measure 400 by 61 metres | [Port of Hamburg](https://www.hafen-hamburg.de/en/all-vessels/ship-specials/ever-alot/) |
| `fibre` | Glass fibre loses 0.16 to 0.2 decibels a kilometre. The lab takes 0.2 | [arXiv 2401.16997](https://www.arxiv.org/pdf/2401.16997), [a patent](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/6785456) |
| `doubleslit` | Single electrons build up stripes behind two slits, 2013 | [arXiv 1210.6243](https://arxiv.org/pdf/1210.6243) |
| `wineglass` | A singer broke a glass at about 105 dB on television in 2005, after a dozen tries | [Live Science](https://www.livescience.com/can-a-voice-really-shatter-glass.html) |
| `wifi` | What walls take away at 2.4 GHz | [Applied EE notebook](https://applied-ee.github.io/ee-notebook/docs/radio-rf/propagation/indoor-vs-outdoor-propagation) |
| `gps` | The satellites fly 20,200 km up, and each goes round Earth twice a day | [GPS.gov](https://www.gps.gov/systems/gps/space) |
| `reactor` | How much heat is left after a reactor stops | [ANS standard 5.1](https://www.ans.org/file/283/5.1-2005-APP-B-Erratum.pdf) |
| `orbital` | How long hydrogen stays in its second level (1.6 billionths of a second) | [University of Texas](https://farside.ph.utexas.edu/teaching/qmech/Quantum/node122.html) |
| `diamond` | One layer of carbon swallows 2.3% of the light | [arXiv 0803.3718](https://arxiv.org/abs/0803.3718) |
| | How weakly the layers of graphite hold on to each other: 5.0 ± 0.3 GPa in single crystals | [arXiv 1008.3639](https://ar5iv.labs.arxiv.org/html/1008.3639) |
| | How stiff diamond is: C11, C12 and C44 are 1076, 125 and 577 GPa | [arXiv 1205.4227](https://arxiv.org/pdf/1205.4227), [Nature Communications](https://ir.library.osaka-u.ac.jp/repo/ouka/all/84476/NatCommun_4_2343.pdf) |
| | How stiff graphite is between its layers, and how far they are apart | [arXiv 1410.3593](https://arxiv.org/pdf/1410.3593), [arXiv 1803.05162](https://arxiv.org/pdf/1803.05162) |
| `snowflake` | Which shapes grow at which cold | [arXiv 1910.09067](https://arxiv.org/abs/1910.09067) |
| `fireworks` | Blue is the hardest colour, because copper salts break apart in the heat | [The Conversation](https://theconversation.com/red-white-but-rarely-blue-the-science-of-fireworks-colors-explained-119284), [NOVA](https://www.pbs.org/wgbh/nova/article/fireworks-chemistry-colors) |
| `eclipse` | The longest total eclipse lasts 7.5 minutes | [NASA](https://science.gsfc.nasa.gov/attic/sunearthday.nasa.gov/2006/facts.php) |
| `tides` | The Bay of Fundy swings in about 13 hours, and its tides reach 16 metres | [Garrett, 1972](https://www.doi.org/10.1038/238441A0), [Government of Canada](https://tides.gc.ca/en/about-tides-and-currents) |
| `phases`, `tides` | What the Moon looks like: its colours and heights | [NASA's CGI Moon Kit](https://svs.gsfc.nasa.gov/4720) |
| `slingshot` | Ulysses passed Jupiter in February 1992 to leave the plane of the planets | [ESA](https://www.cosmos.esa.int/web/ulysses/jupiter-flyby) |
| | Probes to Mercury brake at planets, and Voyager 2 gained speed at Jupiter | [Gravity assist](https://en.wikipedia.org/wiki/Gravity_assist) |
| `threebody` | The path in the shape of an eight was found by computer in 1993 | [Chenciner and Montgomery](https://arxiv.org/abs/math/0011268), [Scientific American](https://www.scientificamerican.com/article/the-three-body-problem/) |
| | The triangle lasts if 27 (*ab* + *bc* + *ca*) < (*a* + *b* + *c*)², which is 25 to 1 when the third body is light | [Lagrange points](https://vanderbei.princeton.edu/nBody_animations/LagrangeL4L5.html), [R. Fitzpatrick](https://farside.ph.utexas.edu/teaching/celestial/Celestial/node86.html) |
| `exoplanet` | The first dip was seen in 1999, with a small telescope | [Charbonneau and others](https://arxiv.org/abs/astro-ph/9911436) |
| | The star TRAPPIST-1 and its planets | [Agol and others](https://arxiv.org/pdf/2010.01074.pdf) |
| | It is 40.5 light years away, and its inner planet takes 1.5 days | [Open Exoplanet Catalogue](https://www.openexoplanetcatalogue.com/planet/TRAPPIST-1%20b/), [NASA](https://science.nasa.gov/exoplanet-catalog/trappist-1-b) |
| `blackhole` | M87*: 6.5 billion Suns, about 55 million light years away | [Event Horizon Telescope](https://iopscience.iop.org/article/10.3847/2041-8213/ab0ec7/meta) |
| | Seen from 17 degrees beside its axis | [arXiv 1909.09385](https://arxiv.org/pdf/1909.09385) |
| | A star like the Sun falls whole into holes heavier than about 100 million Suns. Giants are torn outside of them | [MacLeod and others, 2012](https://arxiv.org/abs/1206.2922) |
| | M87 has old red giants | [Bird and others, 2010](https://arxiv.org/abs/1009.3202) |
| | Black holes draw things out into long, thin shapes, called spaghettification | [NASA](https://science.nasa.gov/universe/what-happens-when-something-gets-too-close-to-a-black-hole/) |
| `galaxies` | Andromeda comes at about 110 km/s and moves sideways at about 57 km/s, with a large error. A later study found 82 | [van der Marel and others](https://ar5iv.labs.arxiv.org/html/1805.04079), [arXiv 2210.07250](https://arxiv.org/pdf/2210.07250), [arXiv 2603.22863](https://arxiv.org/pdf/2603.22863) |
| | A crash within ten billion years is about as likely as none | [Sawala and others](https://arxiv.org/abs/2408.00064) |
| | Between the Sun and its nearest neighbour, 29 million Suns fit in a row | [SMU Physics](https://www.physics.smu.edu/jcotton/ph1311/StarCollision.html) |
| | Our galaxy has some 300 billion stars, and Andromeda a trillion | [Wikipedia](https://en.wikipedia.org/wiki/Andromeda%E2%80%93Milky_Way_collision) |
| | Andromeda's arms wind outward at 9 to 16 degrees, by what is measured, and a ring lies at some 10 kiloparsecs. Ours are drawn with 13 | [arXiv 1306.2913](https://arxiv.org/abs/1306.2913), [arXiv astro-ph/0601314](https://arxiv.org/abs/astro-ph/0601314) |
| | Uneven pull draws tails of stars out of the Mice galaxies, with young blue clusters in them | [ESA/Hubble](https://esahubble.org/images/heic0206h) |
| `quake` | How fast waves are at each depth: the model PREM of 1981. A test compares 16 depths | [Shearer, table A.1](https://www.soest.hawaii.edu/GG/FACULTY/smithkonter/GG631/problemsets/PS14_PREM.pdf) |
| | No P waves arrive from 104 to 140 degrees, and no S waves beyond 104 | [University of Houston](https://uh.edu/~geos6g/1330/interior.html), [Shadow zone](https://en.wikipedia.org/wiki/Shadow_zone) |
| | Inge Lehmann, the quake of 1929 and the paper of 1936 | [APS News](https://www.aps.org/apsnews/2023/08/seismologist-lehmann-earth-inner-core), [AMNH](https://www.amnh.org/learn-teach/curriculum-collections/earth-inside-and-out/inge-lehmann-discoverer-of-the-earth-s-inner-core) |
| | The deepest hole is 12,262 metres deep | [Scientific American](https://www.scientificamerican.com/article/how-deep-is-the-deepest-hole-in-the-world/) |
| `hurricane` | Vamei formed at 1.4° north in December 2001 | [NASA](https://science.nasa.gov/earth/earth-observatory/a-rare-cyclone-on-the-equator-3441/) |
| | The shape of the wind around the eye | [Holland, 1980](https://impacts.ucar.edu/en/publications/an-analytic-model-of-the-wind-and-pressure-profiles-in-hurricanes/) |
| `tsunami` | The wave of 2011 at a buoy in the deep sea | [NOAA](https://nctr.pmel.noaa.gov/honshu20110311/) |
| | A buoy 18 km off Kamaishi, in 204 metres of water, rose by 6.7 metres | [Japan's ports survey](https://www.weather.gov/media/ctwp/PDF/Tohokutsunamiportssurvey.pdf), [EPS](https://earth-planets-space.springeropen.com/articles/10.5047/eps.2011.06.005) |
| | Many fishermen sailed out in time, and some didn't | [IRIDeS](https://www.weather.gov/media/itic-car/marine_guidance/japan/OffshoreEvac_Anawat_2015_vol.32_6.pdf), [news archive](https://jdarchive.org/api/item/1515967) |
| | Where boats are safe | [US guidance](https://www.weather.gov/media/nthmp/MMS/GuidanceforSafeMinimumOffshoreDepthforVesselMovement.pdf) |
| `artery` | A narrow place is felt under effort from about 70% on | [Gould, 1974](https://pubmed.ncbi.nlm.nih.gov/4835753/), [Cleveland Clinic Journal](https://ccjm.org/content/60/1/19.full.pdf) |
| | The pressure lost in a narrow place, by Young and Tsai, with their number 1.52 | [PMC8486142](https://pmc.ncbi.nlm.nih.gov/articles/PMC8486142/), [PMC8410122](https://pmc.ncbi.nlm.nih.gov/articles/PMC8410122/table/T3) |
| `dizzy` | How the inner ear settles, and how slow a turn it misses | [PMC3060364](https://pmc.ncbi.nlm.nih.gov/articles/PMC3060364), [PMC2774407](https://pmc.ncbi.nlm.nih.gov/articles/PMC2774407) |
| | Pilots who trust their feeling in a cloud | [FAA](https://www.faa.gov/pilots/training/airman_education/topics_of_interest/spatial_disorientation) |
| `mri` | How fast brain tissue settles at 3 tesla | [Wansapura and others](https://utsouthwestern.elsevierpure.com/en/publications/nmr-relaxation-times-in-the-human-brain-at-30-tesla), [ISMRM 2006](https://cds.ismrm.org/protected/06MProceedings/PDFfiles/00959.pdf), [PMC6786861](https://pmc.ncbi.nlm.nih.gov/articles/PMC6786861) |
| `ct` | Doses of a scan, and of a year of ordinary life | [ACR](https://www.acr.org/-/media/ACR/Files/Radiology-Safety/Radiation-Safety/Dose-Reference-Card.pdf), [FDA](https://www.fda.gov/radiation-emitting-products/medical-x-ray-imaging/what-are-radiation-risks-ct) |
| | How much X-ray light bone, lung, fat and water swallow | NIST: [bone](https://physics.nist.gov/PhysRefData/XrayMassCoef/ComTab/bone.html), [lung](https://physics.nist.gov/PhysRefData/XrayMassCoef/ComTab/lung.html), [fat](https://physics.nist.gov/PhysRefData/XrayMassCoef/ComTab/adipose.html), [water](https://physics.nist.gov/PhysRefData/XrayMassCoef/ComTab/water.html) |
| `bluesky` | The Sun is about 0.53 degrees wide in our sky: 31.5 to 32.5 minutes of arc | [Angular diameter](https://en.wikipedia.org/wiki/Angular_diameter) |
| | How strongly ozone swallows visible light, at 223 K, each value the mean over 20 nm: Serdyuchenko, Gorshelev and others | [University of Bremen, the numbers](https://www.iup.uni-bremen.de/gruppen/molspec/downloads/serdyuchenkogorshelev5digits.dat), [the paper](https://amt.copernicus.org/articles/7/609/2014/amt-7-609-2014.pdf) |
| | 300 Dobson units of ozone, each 2.687 × 10²⁰ molecules per square metre, in a layer from 10 to 40 km that is thickest at 25 km | [Bruneton's model of the air](https://ebruneton.github.io/precomputed_atmospheric_scattering/atmosphere/demo/demo.cc.html) |
| | How much of the blue overhead comes from ozone: 39, 66 and 76% with the Sun at the horizon and 100, 300 and 500 units, and 3% with a high Sun. The lab gets 44, 70, 79 and 3% (**measured**), and counts no dust | [Lange and others, 2023](https://acp.copernicus.org/articles/23/14829/2023/), after [Hulburt, 1953](https://opg.optica.org/abstract.cfm?URI=josa-43-2-113) |
| | How much light a thick layer sends back when it is thrown about many times: Chandrasekhar's H | [Kawabata and Limaye](https://arxiv.org/pdf/1010.4839) |
| | A wave breaks where it is about 0.78 times as high as the water is deep (McCowan). Sources differ from 0.55 to 0.86 | [Coastal Dynamics](https://geo.libretexts.org/Bookshelves/Oceanography/Coastal_Dynamics_(Bosboom_and_Stive)/05%3A_Coastal_hydrodynamics/5.02%3A_Wave_transformation/5.2.5%3A_Wave_breaking), [Breaker index](https://marinespecies.org/traits/wiki/Breaker_index) |
| | Water without air boils, and then freezes | [University of Oregon](https://pages.uoregon.edu/physdemo/Thermodynamics/Matter/Triple.html) |
| `sailing` | How high and how long waves are after 20 km of open water: the North Sea spectrum of 1973 (JONSWAP) | [Stewart, chapter 16.4](https://geo.libretexts.org/Bookshelves/Oceanography/Introduction_to_Physical_Oceanography_(Stewart)/16:_Ocean_Waves/16.4:_Ocean-Wave_Spectra) |
| | How steep the sea is in a wind, from the Sun's glitter: Cox and Munk, 1954 | [the paper](https://data-ww3.ifremer.fr/BIB/Cox_Munk_JOSA1954.pdf), its formula seen in [Mobley, 2015](https://misclab.umeoce.maine.edu/ftp/classes/OO2015/Readings/Mobley_PolarizedRefl_AO2015_corrected.pdf) |
| | How much of the sea is white, at 6 m/s about 0.2% | [A study of whitecaps, 2016](https://acp.copernicus.org/articles/16/13725/2016/acp-16-13725-2016.pdf) |
| | Gusts are seen as dark patches on the water, "cat's paws" | [Oceanography 101](https://geo.libretexts.org/Bookshelves/Oceanography/Oceanography_101_(Miracosta)/10%3A_Waves/10.08%3A_Cat's_Paws) |
| | The waves behind a boat stay within 19.5° to each side | [Kelvin wake](https://en.wikipedia.org/wiki/Kelvin_wake_pattern). For very fast boats it is [disputed](https://arxiv.org/pdf/1304.2653) |
| `siren` | Besides loudness, shrillness (sharpness) adds most to how annoying a sound is, and roughness hardly any. So the siren has few high overtones | [A listening study](https://journals.publisso.de/en/journals/zaud/volume7/zaud000073) |

## Not settled

- **How high the waves are after 20 km of a moderate breeze** (`sailing`). The 1973 study gives a spectrum and a formula for the energy, and they differ: about 0.56 m
  against 0.44 m. The lab draws the spectrum.

- **How fast lithium moves inside graphite** (`battery`). Measured values go from 10⁻¹⁶ to 10⁻¹¹ m²/s
  ([a study of cracks in graphite](https://iopscience.iop.org/article/10.1149/2.0281504jes)). The lab uses 10⁻¹⁴.
- **How far Foucault's weight swung in 1851** (`pendulum`). Accounts differ. The lab uses 3 metres to each side.
