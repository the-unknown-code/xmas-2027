// The panel's values as exported on 10 December 2026 (23:20): the built-in defaults, applied on every visit — with
// or without ?debug, so production looks the same — before anything saved in this browser (which then overrides them).
/* eslint-disable */
export const DEFAULT_SETTINGS: any = {
    "controllers": {
        "Hide UI around the globe": true
    },
    "folders": {
        "🖼 Living favicon": {
            "controllers": {
                "Frames a second": 12,
                "Snowflake turns (turns a second)": 0.18
            },
            "folders": {}
        },
        "💾 Settings (save · copy · load)": {
            "controllers": {},
            "folders": {}
        },
        "⏱ Performance": {
            "controllers": {
                "frames per second": 105,
                "resolution scale": "100% · pixel ratio 1.00",
                "quality tier": "WebGPU · 90k snow",
                "adaptive resolution": true,
                "stepped down past lowest resolution (0 none · 1 backdrop ½ · 2 backdrop ⅓ + fewer flakes)": 0
            },
            "folders": {}
        },
        "🖱 Mouse trail": {
            "controllers": {
                "trail on": true,
                "length (points)": 20,
                "thickness (px)": 12.5,
                "follow speed": 0.55,
                "curl / whip (0 = none)": 0.08,
                "taper to the tail": 1.15,
                "opacity": 0.85,
                "grey (0 black … 1 white)": 0.79,
                "draw on globe": true,
                "globe line: lasts (s, part 1)": 0.4,
                "globe line: lasts (s, part 2)": 0.45
            },
            "folders": {}
        },
        "🔊 Sound": {
            "controllers": {
                "sound on": true,
                "volume": 0.9,
                "Film music: volume (every film scene's song)": 0.1,
                "Oz music: which piece": "ballad"
            },
            "folders": {
                "Mix: volume by kind": {
                    "controllers": {
                        "mix: music": 1,
                        "mix: wind and blizzard": 1,
                        "mix: globe (water, bubbles, knocks, taps)": 1,
                        "mix: ornaments and objects (clinks, chimes, elastic, finger on glass)": 1,
                        "mix: events (train steam, whistle, bell)": 1,
                        "mix: cues (Wonka chord and voice)": 1.1
                    },
                    "folders": {}
                },
                "Room": {
                    "controllers": {
                        "muffled (far off)": 0.45,
                        "room echo": 0.75,
                        "room hush": 0.3
                    },
                    "folders": {}
                },
                "Wind and snow": {
                    "controllers": {
                        "wind outside": 0.05,
                        "blizzard: snow hiss": 0.31
                    },
                    "folders": {}
                },
                "Globe and objects": {
                    "controllers": {
                        "water slosh": 0.04,
                        "bubbles": 0.31,
                        "globe landing (thud + glass)": 0.69,
                        "ornament elastic: stretch + boing": 0.24,
                        "ornament elastic: release boing ×": 0.34,
                        "finger on the glass: smear squeak": 0.04,
                        "NeverEnding sword: fall and strike": 1,
                        "Polar Express gifts: landing": 1,
                        "Oz emeralds: clinks": 1,
                        "Home Alone fan: whir": 0.18,
                        "baubles clinking": 0.21,
                        "letters stamped": 0.83
                    },
                    "folders": {}
                }
            }
        },
        "🎥 Camera and 3D": {
            "controllers": {},
            "folders": {
                "Camera": {
                    "controllers": {
                        "look around (phone tilt)": 0.83,
                        "scroll to turn: amount per pixel": 0.0016,
                        "room kept each side of the globe (narrow windows)": 1.75,
                        "scroll to turn: easing (higher = snappier)": 1.8
                    },
                    "folders": {}
                },
                "3D glasses (anaglyph)": {
                    "controllers": {
                        "window shake toggles it: turns it takes": 4,
                        "window shake: each swing at least (px)": 40,
                        "window shake: within (s)": 1.2,
                        "3D glasses: depth strength": 0.4,
                        "3D: lift the darks (dark picture)": 0,
                        "3D: invert shift (swap red and cyan)": false,
                        "3D glasses: what sits on the screen (− nearer, + further)": -0.6,
                        "3D glasses: backdrop distance": 0.32
                    },
                    "folders": {}
                }
            }
        },
        "🔮 Globe": {
            "controllers": {},
            "folders": {
                "Shake": {
                    "controllers": {
                        "swap scene on shake": true,
                        "swap threshold": 1.3,
                        "turbulence (live)": 0,
                        "typical sink speed": "4.74 mm/s"
                    },
                    "folders": {}
                },
                "Hand (picking it up)": {
                    "controllers": {
                        "stiffness": 245,
                        "damping": 0.45,
                        "tilt stiffness": 90,
                        "tilt damping": 7,
                        "wrist twist": 0.2,
                        "lift when picked up": 0.16
                    },
                    "folders": {}
                },
                "Liquid": {
                    "controllers": {
                        "glycerin %": 50
                    },
                    "folders": {
                        "Turbulence and swirl": {
                            "controllers": {
                                "shake → turbulence": 5e-06,
                                "turbulence cap": 1.7,
                                "calm-down length": 0.2,
                                "final die-out (s)": 0.5866666666666667,
                                "swirl strength": 0.08,
                                "swirl detail": 1.2
                            },
                            "folders": {}
                        },
                        "Spin and slosh": {
                            "controllers": {
                                "core spin-up (s)": 4.3328204824725125,
                                "wall spin-up (s)": 0.27080128015453203,
                                "spin → turbulence": 0.11,
                                "shake → slosh (follows shake direction)": 1,
                                "slosh duration (s)": 0.32,
                                "shake → rotation": 0.039
                            },
                            "folders": {}
                        }
                    }
                },
                "Flakes inside": {
                    "controllers": {},
                    "folders": {
                        "Weight": {
                            "controllers": {
                                "weight: radius min (µm)": 65,
                                "weight: radius max (µm)": 373,
                                "density (kg/m³)": 1400
                            },
                            "folders": {}
                        },
                        "Amount and size": {
                            "controllers": {
                                "amount": 0.1,
                                "size (largest)": 0.028,
                                "smallest ÷ largest": 0.26,
                                "size spread exponent": 1.1
                            },
                            "folders": {}
                        },
                        "Motion": {
                            "controllers": {
                                "flutter": 0.66,
                                "piece spin: max speed (rad/s)": 0.8,
                                "piece flip: max speed (rad/s)": 1.2,
                                "scatter (random walk)": 0.25,
                                "scatter smoothness (s)": 0.15,
                                "lift off the bed": 1.15,
                                "shake moves all pieces together": 0.79,
                                "stick to glass": 0.175
                            },
                            "folders": {}
                        }
                    }
                },
                "Water and bubbles": {
                    "controllers": {
                        "fill level (1 = full)": 0.95,
                        "water rocking speed (Hz)": 0.5,
                        "water rocking damping": 0.01,
                        "wave height on the surface": 0.074,
                        "ripple when stirred": 0.33,
                        "bubbles when shaken": 2.95,
                        "bubble size: smallest": 0.005,
                        "bubble size: largest": 0.017,
                        "bubble size: spread exponent": 0.4,
                        "air bubble size (full globe only)": 0.005
                    },
                    "folders": {}
                },
                "Glass": {
                    "controllers": {},
                    "folders": {
                        "Refraction": {
                            "controllers": {
                                "glass refraction (n−1)": 0.035,
                                "glass refraction: extra at the rim": 0.19,
                                "backdrop refraction": 0.3,
                                "backdrop distance": 7.4,
                                "backdrop: lens strength (n−1)": 0.195
                            },
                            "folders": {}
                        },
                        "Light and darkness": {
                            "controllers": {
                                "darkness inside globe": 0.75,
                                "light spill at glass bottom": 1.02,
                                "travelling light on the glass rim: strength": 0.54,
                                "travelling light: speed (turns ↺ / ↻)": 0.13
                            },
                            "folders": {}
                        },
                        "Strokes and dirt": {
                            "controllers": {
                                "drawn glass strokes": 1.78,
                                "backlight strokes: strength": 0.36,
                                "backlight strokes: count": 0.5,
                                "wipe marks on glass": 0.08,
                                "reflections: roughness and dirt": 0.75
                            },
                            "folders": {}
                        }
                    }
                },
                "Base": {
                    "controllers": {
                        "base letters: ink reveal time (s)": 4.2,
                        "base: flat shading (face contrast)": 0.075,
                        "base: edge lines": 0.02
                    },
                    "folders": {}
                },
                "Christmas balls on the floor": {
                    "controllers": {
                        "floor balls: tone of the faces": 0.085,
                        "floor balls: line on the edges": 0,
                        "floor balls: follow the pointer": 0.98,
                        "floor balls: how hard they fall": 14.1,
                        "floor balls: how soon they stop": 1.32
                    },
                    "folders": {}
                }
            }
        },
        "🌲 Backdrop": {
            "controllers": {},
            "folders": {
                "Layout and mist": {
                    "controllers": {
                        "backdrop seed": 70.54775606063734,
                        "backdrop swap: takes (s)": 3.2,
                        "backdrop: mist between layers": 1,
                        "light pool height": 0.295
                    },
                    "folders": {}
                },
                "Sequoias": {
                    "controllers": {
                        "sequoias: how dark (lower = darker)": 0.45,
                        "sequoias: light in the mist behind them": 0.42,
                        "sequoias: thickness": 1.22
                    },
                    "folders": {}
                },
                "Moon": {
                    "controllers": {
                        "moon drop: fall time (s)": 0.6,
                        "moon drop: squash and stretch": 0.35,
                        "moon ornament: how far to pull (screen heights)": 0.3,
                        "moon: left … right": -0.36,
                        "moon: height": 0.85,
                        "moon: size": 0.14,
                        "moon: distance (near … very far)": 0.15,
                        "moon: grey … white": 0.63,
                        "moon: mist round its rim": 1.2,
                        "moon: craters before the strike": 0.25,
                        "moon: glow on hover": 0.12,
                        "moonlight: strength": 0.42,
                        "moon up: whole picture brighter by": 0.3,
                        "moonlight: flicker": 0.82
                    },
                    "folders": {}
                },
                "Animals": {
                    "controllers": {
                        "animals: how often (0 = never)": 1,
                        "animals: size (smaller = further off)": 0.82,
                        "animals: out of focus": 0.005
                    },
                    "folders": {}
                },
                "Hanging ornaments": {
                    "controllers": {
                        "hanging ornaments: how many carry a point, spike or beads": 0.16,
                        "ornament ropes: swing strength": 0.09,
                        "elastic rope: stretch on pull": 0.19,
                        "elastic rope: springiness": 174,
                        "note ornaments: stretch on pull": 0.065,
                        "note ornaments: springiness": 470,
                        "elastic rope: damping (low = bouncier)": 8.4,
                        "elastic rope: slack curl": 0.25,
                        "elastic rope: thins when stretched": 1,
                        "elastic rope: fling-away snap": 90,
                        "elastic rope: fly-away acceleration": 7,
                        "elastic rope: fly-away size": 1.4
                    },
                    "folders": {}
                },
                "Sleigh": {
                    "controllers": {
                        "sleigh: tone at its closest (0 = black)": 0.5,
                        "sleigh: smoke trail": 1,
                        "sleigh: seconds the smoke lasts": 2.6,
                        "sleigh: seconds to cross": 6,
                        "sleigh: strides per second": 2.65
                    },
                    "folders": {}
                }
            }
        },
        "❄ Snow outside": {
            "controllers": {},
            "folders": {
                "Everyday snowfall": {
                    "controllers": {
                        "wind speed": 2.5,
                        "gusts": 0,
                        "fall speed": 1.35,
                        "weave": 1.33,
                        "streaks (drawn out along the wind)": 1.09,
                        "middle layer brightness": 0.38,
                        "far layer brightness": 0.5,
                        "snow outside: never darker than": 0.82,
                        "snow outside: motion blur at speed": 1,
                        "snow veils": 0.49,
                        "snow veils: size": 2.25,
                        "snow veils: clear air between (higher = fewer)": -0.21
                    },
                    "folders": {}
                },
                "Blizzards (small · medium · heavy, at random)": {
                    "controllers": {
                        "blizzards now and then": true,
                        "blizzard: every (s) — from": 35,
                        "blizzard: every (s) — to": 45,
                        "blizzard: ornaments blown ×": 1,
                        "blizzard: balls on the floor rolled ×": 1
                    },
                    "folders": {
                        "Small": {
                            "controllers": {
                                "small: wind added (u/s)": 2.5,
                                "small: fall ×(1+…)": 0.4,
                                "small: streaks ×(1+…)": 1.4,
                                "small: weave ×(1+…) (−1 = none)": -0.6,
                                "small: veils ×(1+…)": 1.5,
                                "small: extra snow": 0.35,
                                "small: seconds at its height": 2.5,
                                "small: loudness": 0.5
                            },
                            "folders": {}
                        },
                        "Medium": {
                            "controllers": {
                                "medium: wind added (u/s)": 5,
                                "medium: fall ×(1+…)": 0.6,
                                "medium: streaks ×(1+…)": 2.2,
                                "medium: weave ×(1+…) (−1 = none)": -0.8,
                                "medium: veils ×(1+…)": 2.5,
                                "medium: extra snow": 0.7,
                                "medium: seconds at its height": 3.5,
                                "medium: loudness": 0.8
                            },
                            "folders": {}
                        },
                        "Heavy": {
                            "controllers": {
                                "heavy: wind added (u/s)": 9,
                                "heavy: fall ×(1+…)": 0.8,
                                "heavy: streaks ×(1+…)": 3,
                                "heavy: weave ×(1+…) (−1 = none)": -0.95,
                                "heavy: veils ×(1+…)": 4,
                                "heavy: extra snow": 1,
                                "heavy: seconds at its height": 4.5,
                                "heavy: loudness": 1
                            },
                            "folders": {}
                        }
                    }
                }
            }
        },
        "✨ Scenes and events": {
            "controllers": {
                "Shake out of a film: each swing at least (px)": 30,
                "Shake out of a film: swings back and forth": 3,
                "Shake out of a film: within (s)": 1.2,
                "Shake out of a film: white comes up in (s)": 0.08,
                "Shake out of a film: white clears in (s)": 0.7,
                "🎵 Film music: volume (all films)": 0.1
            },
            "folders": {
                "Go to a scene": {
                    "controllers": {},
                    "folders": {}
                },
                "🎬 Film titles (first time a film scene is found)": {
                    "controllers": {
                        "Every time a scene comes (not only the first)": false,
                        "Shrinks from start to end (of its size)": 0.22,
                        "Letters imperfect (0 clean … 3 rough)": 0.7,
                        "Letter spacing (of the letter size)": 0.03,
                        "Line height (of the letter size)": 1.22,
                        "Strikes in over (s)": 2.75,
                        "Held once lit (s)": 1.1,
                        "Goes over (s)": 2.45,
                        "Size (of the screen)": 0.085,
                        "Up from the bottom": 0.125,
                        "Sparks a second": 305,
                        "Corners round it": true,
                        "Corners: arm length (of the letter size)": 0.7,
                        "Corners: gap from the lettering": 0.75,
                        "Corners: line weight": 0.025,
                        "Corners: come (0 first … 1 after the letters)": 0.6
                    },
                    "folders": {}
                },
                "🚂 The Polar Express": {
                    "controllers": {
                        "Knocks on the floor": 3,
                        "…within (s)": 1.5,
                        "Sideways ≤ × down": 0.5,
                        "Lift before knock": 0.08,
                        "Conductor's cap: size": 1.58,
                        "Trigger to scene change (s)": 2.5
                    },
                    "folders": {
                        "Nutcracker": {
                            "controllers": {
                                "Left/right of the globe": -0.7,
                                "Back/front of the globe": 2.77,
                                "Height": 1.58,
                                "Turn (°)": 23,
                                "Brightness": 0.16,
                                "Jaw snaps a minute": 12.5
                            },
                            "folders": {}
                        },
                        "Falling gifts": {
                            "controllers": {
                                "Fewest": 6,
                                "Most": 9,
                                "Size (on next drop)": 3.1,
                                "Brightness": 0.17,
                                "Nearest to the globe": 1.6,
                                "Farthest from the globe": 2.5,
                                "Wait before the first (s)": 0.1,
                                "Between them (s)": 0.1,
                                "Fall from (height)": 3.5,
                                "Gravity": 9.8,
                                "Bounce": 0.3,
                                "Grip on the floor": 0.55,
                                "Pushed by the pointer": 1,
                                "Weight of a Christmas ball to them": 0.6
                            },
                            "folders": {}
                        },
                        "Far train, steam and ticket": {
                            "controllers": {
                                "Far train speed": 2,
                                "Ground shake as it passes": 1,
                                "Far train height": 0.14,
                                "Far train size": 0.675,
                                "Far train darkness (lower = darker)": 0.74,
                                "Ticket foil, reflection": 0.95,
                                "Ticket foil, holographic sheen": 0.09,
                                "Ticket foil, highlights": 1.96,
                                "Ticket foil, emboss (tiny normal map)": 0.17,
                                "Steam thickness": 0.9,
                                "Steam puff size": 1
                            },
                            "folders": {}
                        },
                        "Festoons of lights in the globe": {
                            "controllers": {
                                "loops": 5,
                                "lamps per loop": 17,
                                "ring radius": 0.63,
                                "height": 0.6,
                                "sag": 0.16,
                                "star size": 0.08
                            },
                            "folders": {}
                        }
                    }
                },
                "🍫 Willy Wonka": {
                    "controllers": {
                        "Times the three chimes are played in order": 3
                    },
                    "folders": {
                        "Trigger caption": {
                            "controllers": {
                                "Caption held (s)": 2.2,
                                "Caption dust": 140,
                                "Caption size": 1
                            },
                            "folders": {}
                        },
                        "Globe spiral": {
                            "controllers": {
                                "Spin speed (turns a second)": 0.4,
                                "Faster in the tornado ×": 10,
                                "Turns": 3.5,
                                "Light band": 0.3,
                                "Dark band": 0.1
                            },
                            "folders": {}
                        },
                        "Oompa tornado": {
                            "controllers": {
                                "Speed round": 7,
                                "Funnel width": 1,
                                "Funnel height": 1,
                                "Carried up": 1,
                                "Tumbling": 1.6
                            },
                            "folders": {}
                        },
                        "Oompa Loompas, hat, bar, gobstoppers": {
                            "controllers": {
                                "Top hat size": 1.37,
                                "Top hat: round to the side (°, + right)": -27.5,
                                "Top hat: tipped over more (°)": 6,
                                "Top hat: turned (°)": 20,
                                "Top hat: tipped back (°)": 4,
                                "Chocolate bar size": 1.6,
                                "Oompa Loompas": 7,
                                "Oompa Loompa size": 0.26,
                                "Oompa Loompa sway tempo (beats a minute)": 119,
                                "Oompa Loompa inset from rim": 0.14,
                                "Oompa Loompa depth (toward us)": 0.14,
                                "Gobstoppers on the floor (next time)": 26,
                                "Gobstoppers fall (× gravity)": 1,
                                "Gobstopper size (next time)": 1.58
                            },
                            "folders": {}
                        }
                    }
                },
                "📖 The NeverEnding Story": {
                    "controllers": {},
                    "folders": {
                        "∞ sign on the glass": {
                            "controllers": {
                                "White smoke in the globe while it is written": 1,
                                "Width": 1.8,
                                "Finger line width": 0.025,
                                "Unsteady hand": 0.27,
                                "Brightness": 1,
                                "Glow (px)": 16.5,
                                "Drawing time (s)": 5,
                                "Held drawn before the flash (s)": 0.5,
                                "Up/down on the glass": -0.11,
                                "Points it is drawn with (on next show)": 900,
                                "Point size (of the line width)": 0.5,
                                "Solid fill under the points": 0.35,
                                "Dust motes a second": 70
                            },
                            "folders": {}
                        },
                        "∞ recognition": {
                            "controllers": {
                                "Seconds of drawing looked at": 2.6,
                                "Smallest loop (radii)": 0.08,
                                "Loops may differ ×": 2.4,
                                "Lying flat ×": 1.2,
                                "Closing distance (radii)": 0.31,
                                "Corner limit (°, higher = more forgiving)": 70,
                                "Shape tolerance (higher = more forgiving)": 0.25
                            },
                            "folders": {}
                        },
                        "Book": {
                            "controllers": {
                                "Size": 1.37,
                                "Height above the snow": 0.5,
                                "Turn (°)": 23,
                                "Lean back (°)": 12,
                                "Bob (height)": 0.03,
                                "Sway (°)": 8
                            },
                            "folders": {}
                        },
                        "Ouroboros on the book": {
                            "controllers": {
                                "Ring size": 0.085,
                                "Body thickness": 0.009,
                                "Head over tail": 0.011,
                                "Facets round the body": 7,
                                "Up the board": 0.06
                            },
                            "folders": {}
                        },
                        "Title on the book": {
                            "controllers": {
                                "Title text (| = new line)": "THE|NEVERENDING|STORY",
                                "Letter size": 0.91,
                                "Down the board": 0.15,
                                "Pressed depth (px)": 1.5,
                                "Relief (shading of the press)": 0.3,
                                "Gold glint": 1,
                                "Glint sharpness": 20
                            },
                            "folders": {}
                        },
                        "Dragon in the sky": {
                            "controllers": {
                                "Size (far end)": 0.02,
                                "Bigger at the near end ×": 1.6,
                                "Laps a second": 0.03,
                                "Height in the sky": 0.72,
                                "Lower at the near end": 0.05,
                                "Side to side": 0.8,
                                "Blur": 1.5,
                                "Tone (of the mist)": 0.8,
                                "Body ripple": 0.03
                            },
                            "folders": {}
                        },
                        "Pearl circlet": {
                            "controllers": {
                                "Pearl size": 0.011,
                                "Band (° down from the top)": 52,
                                "Tipped down at the front (°)": 18,
                                "Strands end at the back (°)": 125,
                                "Drop pearl length": 0.07
                            },
                            "folders": {}
                        },
                        "Falling sword": {
                            "controllers": {
                                "Left/right of the globe": -1.42,
                                "Back/front of the globe": 2.77,
                                "Size": 2.6,
                                "Falls from (height)": 3,
                                "Gravity": 9.8,
                                "Tumble as it falls": 1,
                                "Point into the floor": 0.135,
                                "Turn (°)": 23,
                                "Wait before it falls (s)": 0.3,
                                "Quiver when it strikes": 1.95
                            },
                            "folders": {}
                        },
                        "Stone spires + light": {
                            "controllers": {
                                "Spires: distance to the side": 1.07,
                                "Spires: forward / back": 0.71,
                                "Spires: height": 2.39,
                                "Spires: width": 0.47,
                                "Spires: lean in (°)": 4.5,
                                "Spires: stone tone": -0.27,
                                "Light: strength": 3,
                                "Light: width": 0.89,
                                "Light: starts at height": 4.2,
                                "Light: fades out above globe centre": 0.7
                            },
                            "folders": {}
                        }
                    }
                },
                "🎩 Tin Man (Oz)": {
                    "controllers": {
                        "How many": 1,
                        "Size (the nearest)": 0.11,
                        "Height in the sky": 0.81,
                        "Drift (widths a second)": 0.012,
                        "Bob": 0.011,
                        "Tone (of the mist)": 0.8,
                        "Tin Man heart: height up the chest": 0.235,
                        "Tin Man heart: round from the middle (°)": 2,
                        "Tin Man heart: size": 1.15,
                        "Witch's hat: size": 1.14,
                        "Witch's hat: round to the side (°, + right)": 0.5,
                        "Witch's hat: tipped over more (°)": -1,
                        "Witch's hat: turned (°)": -24,
                        "Witch's hat: tipped back (°)": 0
                    },
                    "folders": {
                        "Falling emeralds": {
                            "controllers": {
                                "Fewest": 39,
                                "Most": 44,
                                "Size (on next drop)": 3.35,
                                "Brightness": 0.27,
                                "Nearest to the globe": 1.3,
                                "Farthest from the globe": 3,
                                "Wait before the first (s)": 0.1,
                                "Between them (s)": 0.015,
                                "Fall from (height)": 4,
                                "Gravity": 9.8,
                                "Bounce": 0.15,
                                "Grip on the floor": 0.45,
                                "Pushed by the pointer": 1,
                                "Weight of a Christmas ball to them": 0.6
                            },
                            "folders": {}
                        },
                        "Brick road on the floor": {
                            "controllers": {
                                "Brick length (across)": 0.19,
                                "Brick depth (along)": 0.25,
                                "Brick height": 0.016,
                                "Mortar gap": 0.002,
                                "Laid unevenly (up and down)": 0.022,
                                "Tipped": 0.044,
                                "Left clear round the base": 1.14,
                                "Yellow (0 grey … 1)": 0.51,
                                "Each brick its own tone": 0.42,
                                "Brightness": 1.55
                            },
                            "folders": {}
                        },
                        "Balloon stripes on the glass": {
                            "controllers": {
                                "Stripes (lit ones; a dark one after each)": 13,
                                "Lit stripe width (of each pair)": 0.5,
                                "Lit tone": 0.38,
                                "Dark tone": 0.1,
                                "Edge softness": 0.01,
                                "Turning (turns a second)": 0.01,
                                "Lean as they run up": 0
                            },
                            "folders": {}
                        },
                        "Tornado → Oz (scroll sideways)": {
                            "controllers": {
                                "tornado: spin for (s)": 2.5,
                                "tornado: at least this fast (turns a second)": 0.6,
                                "globe turning now": "0.00 turns/s · fast for 0.0 s",
                                "tornado: settle after (s)": 2.6,
                                "tornado: how hard things fall": 7,
                                "tornado: globe bounce": 0.3
                            },
                            "folders": {
                                "Tin Man (material)": {
                                    "controllers": {
                                        "Tin Man: reflection": 0.63,
                                        "Tin Man: dull grey under it": 0.14,
                                        "Tin Man: brightness": 0.81,
                                        "Tin Man: highlights": 0.75,
                                        "Tin Man: dents": 0.85,
                                        "Tin Man: brushed streaks": 1.24,
                                        "Tin Man: tarnish": 0.49
                                    },
                                    "folders": {}
                                }
                            }
                        }
                    }
                },
                "🌙 Méliès (Le Voyage)": {
                    "controllers": {},
                    "folders": {
                        "Moon rocket (hold the moon)": {
                            "controllers": {},
                            "folders": {
                                "Rocket and launch": {
                                    "controllers": {
                                        "rocket: position along its ramp": 0.055,
                                        "launch: seconds to hold on the moon": 2.6,
                                        "blast: strength": 5.1,
                                        "blast: area (width and height)": 0.76,
                                        "blast: reach along the ground": 0.63,
                                        "blast: carries the snow round the globe": 0.22
                                    },
                                    "folders": {}
                                },
                                "While the moon is held": {
                                    "controllers": {
                                        "moon held: light behind it": 0.06,
                                        "moon held: flicker over the whole picture": 1.05,
                                        "moon held: how late the storm comes on": 4,
                                        "moon held: wind speed": 2.5,
                                        "moon held: gusts": 0,
                                        "moon held: fall speed": 1.35,
                                        "moon held: weave": 1.33,
                                        "moon held: streaks": 1.09,
                                        "moon held: snow veils": 0.49
                                    },
                                    "folders": {}
                                },
                                "Moon floor (craters on the ground)": {
                                    "controllers": {
                                        "big craters: how many across": 0.8,
                                        "small craters: how many across": 2.6,
                                        "bowls: how deep": 0.6,
                                        "places with no crater": 0.35,
                                        "rims: how high": 0.15,
                                        "lit walls: light of their own (dark foreground)": 0.25,
                                        "moon floor: paler than snow by": 0.12
                                    },
                                    "folders": {}
                                },
                                "Capsule and struck moon": {
                                    "controllers": {
                                        "capsule in flight: black … grey": 0.004,
                                        "capsule: seconds to reach the moon": 0.85,
                                        "capsule strikes: shake of the picture": 1,
                                        "struck moon: seconds to reveal": 1,
                                        "struck moon: flat (as painted … two tones)": 0.85,
                                        "struck moon: out of focus": 1.95,
                                        "struck moon: grey of the darks": 0.245,
                                        "struck moon: grey of the lights": 0.66
                                    },
                                    "folders": {}
                                },
                                "Film frame and title": {
                                    "controllers": {
                                        "film frames: seconds to grow in": 1.6,
                                        "film frame: size": 1.38,
                                        "film frame: layers": 10,
                                        "film frame: distance between layers": 0.132,
                                        "film frame: card brightness (0 = black)": 0,
                                        "film frame: drawn line, width": 0,
                                        "film frame: drawn line, black … white": 0,
                                        "film frame: weave and flicker": 0,
                                        "film title: seconds to arrive": 2.4,
                                        "film title: height": 0.51,
                                        "film title: layers": 3,
                                        "film title: distance between layers": 0.016
                                    },
                                    "folders": {}
                                }
                            }
                        }
                    }
                },
                "🏠 Home Alone · Scrooge": {
                    "controllers": {
                        "Home Alone: seconds away from the tab (from the House only)": 2,
                        "Home Alone battle plan: left edge": 0,
                        "Home Alone battle plan: right edge": 1,
                        "Home Alone battle plan: bottom": -0.61,
                        "Home Alone battle plan: top": 1,
                        "Home Alone battle plan: paint lightness (0 black)": 0,
                        "Home Alone battle plan: paper cut away above (lightness)": 0.8,
                        "Home Alone feathers: how many (next time)": 83,
                        "Home Alone feathers: start falling after (s, next time)": 0.2,
                        "Home Alone feathers: smallest size": 1.6,
                        "Home Alone feathers: biggest size": 3.2,
                        "Home Alone feathers: falling speed": 0.51,
                        "Home Alone feathers: sway as they fall": 1.35,
                        "Home Alone fan: side": -2.12,
                        "Home Alone fan: forward / back": 0.45,
                        "Home Alone fan: size": 4.28,
                        "Home Alone fan: head swings each way (°)": 20,
                        "Home Alone fan: how hard it blows": 6.55,
                        "Home Alone fan: how far its wind reaches": 4.6,
                        "Paint cans: hung from how high": 2.13,
                        "Paint cans: how far out from the middle (each side)": 1.25,
                        "Paint cans: how far behind the globe they swing": 0.4,
                        "Paint cans: window shake, each swing at least (px)": 18,
                        "Paint cans: window shake, turns it takes": 3,
                        "Paint cans: start of the swing, out to the side (°)": 30,
                        "Paint cans: rope length": 1,
                        "Paint cans: size": 2.15,
                        "Paint cans: bounce off the glass": 0.4,
                        "Paint cans: swing dies away": 0.18,
                        "Paint cans: how hard they knock the globe": 0.5,
                        "Home Alone: how often someone passes (each floor)": 0.11,
                        "Home Alone: shadow darkness": 0.89,
                        "Home Alone: how brisk they are": 1.25,
                        "The House: size (next time it is built)": 1.73,
                        "The House: forward / back (next time)": -0.08,
                        "The House: share of lights lit (next time)": 1,
                        "Scrooge: idle smoke visit no.": 3
                    },
                    "folders": {}
                },
                "🖼 Film backdrop sprites": {
                    "controllers": {
                        "Size": 1.37,
                        "Feet sunk into the snow": 0.012,
                        "Clear middle": 0.01,
                        "Blur": 1.5,
                        "front (darkest): size from (×)": 0.5,
                        "front (darkest): size to (×)": 1,
                        "front (darkest): tone": 0.8,
                        "middle: size from (×)": 0.75,
                        "middle: size to (×)": 1.76,
                        "middle: tone": 0.87,
                        "back (palest): size from (×)": 1.5,
                        "back (palest): size to (×)": 3,
                        "back (palest): tone": 0.94
                    },
                    "folders": {}
                },
                "Eyes in the fog": {
                    "controllers": {
                        "eyes on far trees: lift above the tree": 0.285,
                        "eyes caught: scene brightness": 0.4,
                        "eyes caught: backdrop darker than the rest": 0.7
                    },
                    "folders": {}
                },
                "Idle smoke (after stillness)": {
                    "controllers": {
                        "lock: keep it on screen": false,
                        "seconds of stillness before it comes": 75
                    },
                    "folders": {
                        "Smoke": {
                            "controllers": {
                                "smoke: how much of the glass it covers": 0.91,
                                "smoke: how far out to the rim": 0.99,
                                "smoke: turns per minute": 3.01,
                                "smoke: light inside it": 1.73
                            },
                            "folders": {}
                        },
                        "3D word": {
                            "controllers": {
                                "3D word: how much darker than the smoke": 0,
                                "3D word: size (smaller number = bigger)": 2.6,
                                "3D word: how much the ball bends it": 0.8,
                                "3D word: depth (0 middle, 1 glass front, more = pops out)": 0.13
                            },
                            "folders": {}
                        }
                    }
                }
            }
        },
        "🎞 Picture (post)": {
            "controllers": {},
            "folders": {
                "Tone": {
                    "controllers": {
                        "contrast": 1.23,
                        "grain": 0.06,
                        "vignette": 1,
                        "bloom": 0,
                        "grain animation (changes per second)": 0
                    },
                    "folders": {}
                },
                "Light and fog": {
                    "controllers": {
                        "backlight in globe": 0.1,
                        "light rays": 0.06,
                        "backdrop fog": 0.3,
                        "lit snow banks": 0.5,
                        "light pool behind globe": 0.25,
                        "backlight behind globe": 0.115
                    },
                    "folders": {}
                },
                "Painted look": {
                    "controllers": {
                        "brush strokes (painted look)": 0.34,
                        "brush strokes: whole scene … only darks": 0.52
                    },
                    "folders": {}
                },
                "Film dirt": {
                    "controllers": {
                        "dirt: specks and hairs": 0.23,
                        "dirt: smudged tone": 0.06,
                        "dirt: size": 0.3
                    },
                    "folders": {
                        "Méliès: the dirt of a running film": {
                            "controllers": {
                                "Méliès dirt: specks and hairs": 0.45,
                                "Méliès dirt: smudged tone": 0.45,
                                "Méliès dirt: size": 0.73
                            },
                            "folders": {}
                        }
                    }
                }
            }
        }
    }
}
