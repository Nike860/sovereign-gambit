import React, {forwardRef} from 'react';
import * as THREE from 'three';
import {PIECE_SETS, type ColorThemePalette} from './constants';
import type {PieceColor, PieceSetId, PieceType} from './types';

export interface ChessPieceMeshProps {
  type: PieceType;
  color: PieceColor;
  pieceSet: PieceSetId;
  palette: ColorThemePalette;
  isSelected?: boolean;
  isCheckedKing?: boolean;
  position?: [number, number, number];
  rotation?: [number, number, number];
  onClick?: (e: any) => void;
  onPointerOver?: (e: any) => void;
  onPointerOut?: (e: any) => void;
  [key: string]: any;
}

const DEFAULT_POS: [number, number, number] = [0, 0, 0];
const DEFAULT_ROT: [number, number, number] = [0, 0, 0];

/**
 * Procedural 3D Chess Piece sculpted for 8 distinct themed skins:
 * - 'classic': Beveled Staunton Grandmaster
 * - 'crusader': Ironwood Crusaders (shields, helms, towers, crowns)
 * - 'astral': Floating faceted crystal monoliths with orbital halos
 * - 'clockwork': Brass gearwork automatons with cogs & flywheels
 * - 'shogun': Crimson Shogun (kabuto horns, pagodas, katana crests)
 * - 'pharaoh': Solar Pharaoh (stepped pyramids, obelisks, solar disks)
 * - 'cyber': Neon Cyber (hover-thruster pods, glowing visors, wireframe halos)
 * - 'eldritch': Abyssal Relics (horned void totems, floating runic rings)
 *
 * Strictly floor-aligned at Y = 0 and authored facing -Z.
 */
export const ChessPieceMesh = React.memo(
  forwardRef<THREE.Group, ChessPieceMeshProps>(function ChessPieceMesh(
    {
      type,
      color,
      pieceSet,
      palette,
      isSelected = false,
      isCheckedKing = false,
      position = DEFAULT_POS,
      rotation = DEFAULT_ROT,
      onClick,
      onPointerOver,
      onPointerOut,
    },
    ref,
  ) {
    const setMeta = PIECE_SETS[pieceSet];
    const mainColor = color === 'w' ? palette.whitePiece : palette.blackPiece;
    const accentColor = color === 'w' ? palette.whiteAccent : palette.blackAccent;
    const trimColor = color === 'w' ? '#d4af37' : '#94a3b8';

    const isGlowingSet =
      pieceSet === 'astral' || pieceSet === 'cyber' || pieceSet === 'eldritch';
    const glowTint =
      pieceSet === 'cyber'
        ? color === 'w'
          ? '#22d3ee'
          : '#f43f5e'
        : pieceSet === 'eldritch'
          ? color === 'w'
            ? '#34d399'
            : '#c084fc'
          : accentColor;

    const emissive = isCheckedKing
      ? '#ef4444'
      : isSelected
        ? palette.selectGlow
        : isGlowingSet
          ? glowTint
          : '#000000';
    const emissiveIntensity = isCheckedKing
      ? 0.55
      : isSelected
        ? 0.35
        : isGlowingSet
          ? 0.18
          : 0;

    const accentEmissive = isCheckedKing
      ? '#ff3344'
      : isGlowingSet
        ? glowTint
        : isSelected
          ? palette.selectGlow
          : '#000000';
    const accentEmissiveIntensity = isCheckedKing
      ? 0.9
      : isGlowingSet
        ? 0.85
        : isSelected
          ? 0.5
          : 0.08;

    const metalness =
      pieceSet === 'clockwork' || pieceSet === 'cyber'
        ? color === 'w'
          ? 0.58
          : 0.76
        : setMeta.metalness;
    const roughness = setMeta.roughness;

    const renderBase = (radius = 0.33, height = 0.12) => {
      if (pieceSet === 'astral' || pieceSet === 'cyber') {
        return (
          <group>
            <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
              <cylinderGeometry
                args={[
                  radius * 0.86,
                  radius,
                  0.08,
                  pieceSet === 'cyber' ? 8 : 6,
                ]}
              />
              <meshStandardMaterial
                color={mainColor}
                metalness={0.55}
                roughness={0.22}
                emissive={emissive}
                emissiveIntensity={emissiveIntensity}
              />
            </mesh>
            <mesh position={[0, 0.095, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[radius * 0.78, 0.024, 8, 24]} />
              <meshStandardMaterial
                color={glowTint}
                emissive={accentEmissive}
                emissiveIntensity={accentEmissiveIntensity + 0.35}
                metalness={0.5}
                roughness={0.2}
              />
            </mesh>
          </group>
        );
      }
      if (pieceSet === 'pharaoh') {
        // Stepped temple plinth base
        return (
          <group>
            <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
              <boxGeometry args={[radius * 1.9, 0.09, radius * 1.9]} />
              <meshStandardMaterial
                color={mainColor}
                metalness={metalness}
                roughness={roughness}
                emissive={emissive}
                emissiveIntensity={emissiveIntensity}
              />
            </mesh>
            <mesh position={[0, 0.11, 0]} castShadow>
              <boxGeometry args={[radius * 1.56, 0.05, radius * 1.56]} />
              <meshStandardMaterial
                color={accentColor}
                metalness={0.75}
                roughness={0.22}
                emissive={accentEmissive}
                emissiveIntensity={accentEmissiveIntensity}
              />
            </mesh>
          </group>
        );
      }
      if (pieceSet === 'shogun') {
        // Lacquered octagon plinth with gold bevel
        return (
          <group>
            <mesh position={[0, 0.055, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[radius * 0.9, radius * 1.04, 0.11, 8]} />
              <meshStandardMaterial
                color={mainColor}
                metalness={metalness}
                roughness={0.25}
                emissive={emissive}
                emissiveIntensity={emissiveIntensity}
              />
            </mesh>
            <mesh position={[0, 0.12, 0]} castShadow>
              <cylinderGeometry args={[radius * 0.78, radius * 0.88, 0.035, 8]} />
              <meshStandardMaterial
                color={accentColor}
                metalness={0.75}
                roughness={0.22}
                emissive={accentEmissive}
                emissiveIntensity={accentEmissiveIntensity}
              />
            </mesh>
          </group>
        );
      }
      if (pieceSet === 'eldritch') {
        // Jagged obsidian claw pedestal
        return (
          <group>
            <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[radius * 0.78, radius * 1.05, 0.1, 5]} />
              <meshStandardMaterial
                color={mainColor}
                metalness={0.35}
                roughness={0.32}
                flatShading
                emissive={emissive}
                emissiveIntensity={emissiveIntensity}
              />
            </mesh>
            <mesh position={[0, 0.11, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[radius * 0.7, 0.025, 6, 5]} />
              <meshStandardMaterial
                color={glowTint}
                emissive={accentEmissive}
                emissiveIntensity={accentEmissiveIntensity + 0.3}
              />
            </mesh>
          </group>
        );
      }
      if (pieceSet === 'clockwork') {
        return (
          <group>
            <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[radius * 0.92, radius, height, 12]} />
              <meshStandardMaterial
                color={mainColor}
                metalness={metalness}
                roughness={roughness}
                emissive={emissive}
                emissiveIntensity={emissiveIntensity}
              />
            </mesh>
            <mesh position={[0, height + 0.03, 0]} castShadow>
              <cylinderGeometry args={[radius * 0.98, radius * 0.98, 0.05, 8]} />
              <meshStandardMaterial
                color={accentColor}
                metalness={0.78}
                roughness={0.22}
                emissive={accentEmissive}
                emissiveIntensity={accentEmissiveIntensity}
              />
            </mesh>
          </group>
        );
      }
      return (
        <group>
          <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[radius * 0.88, radius, height, 20]} />
            <meshStandardMaterial
              color={mainColor}
              metalness={metalness}
              roughness={roughness}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
          <mesh position={[0, height + 0.025, 0]} castShadow>
            <cylinderGeometry args={[radius * 0.76, radius * 0.84, 0.05, 20]} />
            <meshStandardMaterial
              color={accentColor}
              metalness={0.6}
              roughness={0.28}
              emissive={accentEmissive}
              emissiveIntensity={accentEmissiveIntensity}
            />
          </mesh>
        </group>
      );
    };

    const renderBody = () => {
      // --- PAWN ---
      if (type === 'p') {
        if (pieceSet === 'shogun') {
          return (
            <group>
              {renderBase(0.3, 0.11)}
              {/* Ashigaru lamellae torso */}
              <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.14, 0.22, 0.36, 8]} />
                <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
              </mesh>
              {/* Jingasa conical war hat */}
              <mesh position={[0, 0.62, 0]} castShadow>
                <coneGeometry args={[0.25, 0.16, 12]} />
                <meshStandardMaterial color={accentColor} metalness={0.72} roughness={0.24} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity} />
              </mesh>
              {/* Front crescent crest facing -Z */}
              <mesh position={[0, 0.68, -0.11]} rotation={[0.35, 0, 0]}>
                <boxGeometry args={[0.14, 0.04, 0.03]} />
                <meshStandardMaterial color={trimColor} metalness={0.85} roughness={0.2} />
              </mesh>
            </group>
          );
        }
        if (pieceSet === 'pharaoh') {
          return (
            <group>
              {renderBase(0.3, 0.11)}
              {/* Stepped Pyramid */}
              <mesh position={[0, 0.38, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                <coneGeometry args={[0.28, 0.52, 4]} />
                <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} flatShading emissive={emissive} emissiveIntensity={emissiveIntensity} />
              </mesh>
              {/* Golden Capstone */}
              <mesh position={[0, 0.68, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                <coneGeometry args={[0.11, 0.18, 4]} />
                <meshStandardMaterial color={accentColor} metalness={0.82} roughness={0.18} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity} />
              </mesh>
            </group>
          );
        }
        if (pieceSet === 'cyber') {
          return (
            <group>
              {renderBase(0.29, 0.1)}
              <mesh position={[0, 0.38, 0]} castShadow>
                <cylinderGeometry args={[0.16, 0.19, 0.38, 8]} />
                <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
              </mesh>
              {/* Visor dome facing -Z */}
              <mesh position={[0, 0.66, 0]} castShadow>
                <octahedronGeometry args={[0.16, 1]} />
                <meshStandardMaterial color={mainColor} metalness={0.75} roughness={0.16} />
              </mesh>
              <mesh position={[0, 0.67, -0.14]}>
                <boxGeometry args={[0.18, 0.055, 0.05]} />
                <meshStandardMaterial color={glowTint} emissive={glowTint} emissiveIntensity={1.1} />
              </mesh>
            </group>
          );
        }
        if (pieceSet === 'eldritch') {
          return (
            <group>
              {renderBase(0.3, 0.1)}
              <mesh position={[0, 0.4, 0]} rotation={[0, 0.4, 0]} castShadow>
                <coneGeometry args={[0.2, 0.58, 5]} />
                <meshStandardMaterial color={mainColor} metalness={0.35} roughness={0.28} flatShading emissive={emissive} emissiveIntensity={emissiveIntensity} />
              </mesh>
              {/* Floating Eye Orb */}
              <mesh position={[0, 0.74, -0.02]}>
                <sphereGeometry args={[0.11, 12, 12]} />
                <meshStandardMaterial color={glowTint} emissive={glowTint} emissiveIntensity={1.0} />
              </mesh>
            </group>
          );
        }
        if (pieceSet === 'crusader') {
          return (
            <group>
              {renderBase(0.3, 0.11)}
              <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.13, 0.21, 0.38, 8]} />
                <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
              </mesh>
              <mesh position={[0, 0.62, 0]} castShadow>
                <cylinderGeometry args={[0.14, 0.15, 0.2, 8]} />
                <meshStandardMaterial color={mainColor} metalness={metalness + 0.15} roughness={0.28} emissive={emissive} emissiveIntensity={emissiveIntensity} />
              </mesh>
              <mesh position={[0, 0.63, -0.13]}>
                <boxGeometry args={[0.16, 0.045, 0.04]} />
                <meshStandardMaterial color={accentColor} metalness={0.8} roughness={0.2} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity} />
              </mesh>
              <mesh position={[0, 0.35, -0.21]} castShadow>
                <boxGeometry args={[0.22, 0.28, 0.05]} />
                <meshStandardMaterial color={accentColor} metalness={0.65} roughness={0.25} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity} />
              </mesh>
            </group>
          );
        }
        if (pieceSet === 'astral') {
          return (
            <group>
              {renderBase(0.29, 0.09)}
              <mesh position={[0, 0.42, 0]} castShadow>
                <octahedronGeometry args={[0.2, 0]} />
                <meshStandardMaterial color={mainColor} metalness={0.3} roughness={0.18} flatShading emissive={emissive} emissiveIntensity={emissiveIntensity} />
              </mesh>
              <mesh position={[0, 0.72, 0]} castShadow>
                <octahedronGeometry args={[0.11, 0]} />
                <meshStandardMaterial color={accentColor} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity + 0.3} flatShading />
              </mesh>
            </group>
          );
        }
        if (pieceSet === 'clockwork') {
          return (
            <group>
              {renderBase(0.3, 0.11)}
              <mesh position={[0, 0.34, 0]} castShadow>
                <cylinderGeometry args={[0.14, 0.2, 0.34, 10]} />
                <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
              </mesh>
              <mesh position={[0, 0.54, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.15, 0.03, 8, 16]} />
                <meshStandardMaterial color={accentColor} metalness={0.8} roughness={0.2} />
              </mesh>
              <mesh position={[0, 0.68, 0]} castShadow>
                <sphereGeometry args={[0.13, 14, 14]} />
                <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
              </mesh>
            </group>
          );
        }
        return (
          <group>
            {renderBase(0.3, 0.11)}
            <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.11, 0.21, 0.36, 18]} />
              <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
            </mesh>
            <mesh position={[0, 0.54, 0]} castShadow>
              <cylinderGeometry args={[0.16, 0.13, 0.06, 18]} />
              <meshStandardMaterial color={accentColor} metalness={0.5} roughness={0.25} />
            </mesh>
            <mesh position={[0, 0.69, 0]} castShadow>
              <sphereGeometry args={[0.145, 18, 16]} />
              <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
            </mesh>
          </group>
        );
      }

      // --- ROOK ---
      if (type === 'r') {
        if (pieceSet === 'shogun') {
          // Tiered Pagoda Watchtower
          return (
            <group>
              {renderBase(0.35, 0.11)}
              <mesh position={[0, 0.36, 0]} castShadow>
                <boxGeometry args={[0.36, 0.42, 0.36]} />
                <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
              </mesh>
              <mesh position={[0, 0.58, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                <coneGeometry args={[0.38, 0.14, 4]} />
                <meshStandardMaterial color={accentColor} metalness={0.7} roughness={0.25} />
              </mesh>
              <mesh position={[0, 0.74, 0]} castShadow>
                <boxGeometry args={[0.26, 0.24, 0.26]} />
                <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} />
              </mesh>
              <mesh position={[0, 0.92, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                <coneGeometry args={[0.3, 0.16, 4]} />
                <meshStandardMaterial color={accentColor} metalness={0.75} roughness={0.22} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity} />
              </mesh>
            </group>
          );
        }
        if (pieceSet === 'pharaoh') {
          // Twin Pylon Temple Obelisk
          return (
            <group>
              {renderBase(0.35, 0.11)}
              <mesh position={[0, 0.54, 0]} castShadow>
                <cylinderGeometry args={[0.15, 0.25, 0.76, 4]} />
                <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} flatShading emissive={emissive} emissiveIntensity={emissiveIntensity} />
              </mesh>
              <mesh position={[0, 0.98, 0]} castShadow>
                <coneGeometry args={[0.16, 0.18, 4]} />
                <meshStandardMaterial color={accentColor} metalness={0.85} roughness={0.18} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity} />
              </mesh>
            </group>
          );
        }
        if (pieceSet === 'cyber') {
          return (
            <group>
              {renderBase(0.34, 0.1)}
              <mesh position={[0, 0.52, 0]} castShadow>
                <boxGeometry args={[0.34, 0.68, 0.34]} />
                <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
              </mesh>
              <mesh position={[0, 0.52, 0]}>
                <boxGeometry args={[0.38, 0.1, 0.38]} />
                <meshStandardMaterial color={glowTint} emissive={glowTint} emissiveIntensity={1.0} />
              </mesh>
              <mesh position={[0, 0.9, 0]}>
                <boxGeometry args={[0.4, 0.1, 0.4]} />
                <meshStandardMaterial color={glowTint} emissive={glowTint} emissiveIntensity={0.95} wireframe />
              </mesh>
            </group>
          );
        }
        if (pieceSet === 'eldritch') {
          return (
            <group>
              {renderBase(0.35, 0.1)}
              <mesh position={[0, 0.52, 0]} castShadow>
                <cylinderGeometry args={[0.23, 0.18, 0.72, 5]} />
                <meshStandardMaterial color={mainColor} metalness={0.35} roughness={0.28} flatShading emissive={emissive} emissiveIntensity={emissiveIntensity} />
              </mesh>
              {[0, 1, 2, 3, 4].map((i) => {
                const a = (i / 5) * Math.PI * 2;
                return (
                  <mesh key={i} position={[Math.cos(a) * 0.2, 0.98, Math.sin(a) * 0.2]} rotation={[Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2]} castShadow>
                    <coneGeometry args={[0.06, 0.28, 4]} />
                    <meshStandardMaterial color={glowTint} emissive={glowTint} emissiveIntensity={0.8} />
                  </mesh>
                );
              })}
            </group>
          );
        }
        if (pieceSet === 'astral') {
          return (
            <group>
              {renderBase(0.34, 0.1)}
              <mesh position={[0, 0.52, 0]} castShadow>
                <boxGeometry args={[0.32, 0.62, 0.32]} />
                <meshStandardMaterial color={mainColor} metalness={0.38} roughness={0.2} flatShading emissive={emissive} emissiveIntensity={emissiveIntensity} />
              </mesh>
              {[-0.16, 0.16].map((x) =>
                [-0.16, 0.16].map((z) => (
                  <mesh key={`${x}_${z}`} position={[x, 0.94, z]} castShadow>
                    <boxGeometry args={[0.1, 0.2, 0.1]} />
                    <meshStandardMaterial color={accentColor} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity + 0.3} />
                  </mesh>
                )),
              )}
            </group>
          );
        }
        if (pieceSet === 'clockwork') {
          return (
            <group>
              {renderBase(0.35, 0.12)}
              <mesh position={[0, 0.48, 0]} castShadow>
                <cylinderGeometry args={[0.2, 0.26, 0.58, 10]} />
                <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
              </mesh>
              <mesh position={[0, 0.82, 0]} castShadow>
                <cylinderGeometry args={[0.27, 0.23, 0.14, 10]} />
                <meshStandardMaterial color={accentColor} metalness={0.8} roughness={0.22} />
              </mesh>
              {[0, 1, 2, 3, 4, 5].map((i) => {
                const ang = (i / 6) * Math.PI * 2;
                return (
                  <mesh key={i} position={[Math.cos(ang) * 0.21, 0.95, Math.sin(ang) * 0.21]} castShadow>
                    <boxGeometry args={[0.09, 0.14, 0.09]} />
                    <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} />
                  </mesh>
                );
              })}
            </group>
          );
        }
        const turretCount = pieceSet === 'crusader' ? 4 : 6;
        return (
          <group>
            {renderBase(0.35, 0.12)}
            <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.19, 0.25, 0.6, pieceSet === 'crusader' ? 4 : 18]} />
              <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
            </mesh>
            <mesh position={[0, 0.82, 0]} castShadow>
              <cylinderGeometry args={[0.26, 0.22, 0.14, pieceSet === 'crusader' ? 4 : 18]} />
              <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
            </mesh>
            {Array.from({length: turretCount}).map((_, i) => {
              const ang = (i / turretCount) * Math.PI * 2 + Math.PI / 4;
              return (
                <mesh key={i} position={[Math.cos(ang) * 0.19, 0.96, Math.sin(ang) * 0.19]} castShadow>
                  <boxGeometry args={[0.1, 0.14, 0.1]} />
                  <meshStandardMaterial color={i % 2 === 0 ? mainColor : accentColor} metalness={metalness} roughness={roughness} />
                </mesh>
              );
            })}
          </group>
        );
      }

      // --- KNIGHT (Explicitly facing -Z!) ---
      if (type === 'n') {
        if (pieceSet === 'shogun') {
          // Armored Kabuto Samurai Steed with V-horns facing -Z
          return (
            <group>
              {renderBase(0.35, 0.11)}
              <mesh position={[0, 0.44, 0.03]} castShadow>
                <cylinderGeometry args={[0.16, 0.24, 0.56, 8]} />
                <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
              </mesh>
              <mesh position={[0, 0.8, -0.1]} rotation={[0.35, 0, 0]} castShadow>
                <boxGeometry args={[0.2, 0.22, 0.36]} />
                <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} />
              </mesh>
              {/* Golden Kabuto V-Horns facing -Z */}
              <mesh position={[-0.12, 0.98, -0.14]} rotation={[0.2, 0, 0.55]} castShadow>
                <boxGeometry args={[0.045, 0.28, 0.035]} />
                <meshStandardMaterial color={accentColor} metalness={0.85} roughness={0.18} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity} />
              </mesh>
              <mesh position={[0.12, 0.98, -0.14]} rotation={[0.2, 0, -0.55]} castShadow>
                <boxGeometry args={[0.045, 0.28, 0.035]} />
                <meshStandardMaterial color={accentColor} metalness={0.85} roughness={0.18} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity} />
              </mesh>
            </group>
          );
        }
        if (pieceSet === 'pharaoh') {
          // Jackal Guardian Bust facing -Z
          return (
            <group>
              {renderBase(0.35, 0.11)}
              <mesh position={[0, 0.44, 0.02]} castShadow>
                <cylinderGeometry args={[0.14, 0.24, 0.56, 6]} />
                <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
              </mesh>
              {/* Elongated Jackal Snout pointing -Z */}
              <mesh position={[0, 0.78, -0.16]} rotation={[0.2, 0, 0]} castShadow>
                <boxGeometry args={[0.16, 0.16, 0.4]} />
                <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} />
              </mesh>
              {/* Tall upright Jackal Ears */}
              <mesh position={[-0.08, 1.04, 0.02]} castShadow>
                <coneGeometry args={[0.045, 0.32, 4]} />
                <meshStandardMaterial color={accentColor} metalness={0.8} roughness={0.2} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity} />
              </mesh>
              <mesh position={[0.08, 1.04, 0.02]} castShadow>
                <coneGeometry args={[0.045, 0.32, 4]} />
                <meshStandardMaterial color={accentColor} metalness={0.8} roughness={0.2} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity} />
              </mesh>
            </group>
          );
        }
        if (pieceSet === 'cyber' || pieceSet === 'astral' || pieceSet === 'eldritch') {
          return (
            <group>
              {renderBase(0.34, 0.1)}
              <mesh position={[0, 0.48, 0.04]} rotation={[-0.25, 0, 0]} castShadow>
                <coneGeometry args={[0.22, 0.66, pieceSet === 'cyber' ? 6 : 5]} />
                <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} flatShading emissive={emissive} emissiveIntensity={emissiveIntensity} />
              </mesh>
              <mesh position={[0, 0.82, -0.16]} rotation={[1.2, 0, 0]} castShadow>
                <coneGeometry args={[0.14, 0.44, 4]} />
                <meshStandardMaterial color={glowTint} emissive={glowTint} emissiveIntensity={0.85} flatShading />
              </mesh>
              <mesh position={[0, 0.98, 0.04]} rotation={[0.4, 0, 0]}>
                <octahedronGeometry args={[0.12, 0]} />
                <meshStandardMaterial color={mainColor} metalness={0.5} roughness={0.18} flatShading />
              </mesh>
            </group>
          );
        }
        return (
          <group>
            {renderBase(0.35, 0.12)}
            <mesh position={[0, 0.38, 0.04]} rotation={[0.15, 0, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.15, 0.23, 0.46, 12]} />
              <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
            </mesh>
            <mesh position={[0, 0.68, 0.02]} rotation={[-0.28, 0, 0]} castShadow>
              <boxGeometry args={[0.21, 0.36, 0.26]} />
              <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
            </mesh>
            <mesh position={[0, 0.84, -0.14]} rotation={[0.38, 0, 0]} castShadow>
              <boxGeometry args={[0.18, 0.19, 0.36]} />
              <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
            </mesh>
            <mesh position={[0, 0.72, 0.15]} rotation={[-0.25, 0, 0]} castShadow>
              <boxGeometry args={[0.08, 0.46, 0.11]} />
              <meshStandardMaterial color={accentColor} metalness={0.68} roughness={0.24} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity} />
            </mesh>
            <mesh position={[-0.07, 1.0, 0.01]} rotation={[0.2, 0, 0.18]} castShadow>
              <coneGeometry args={[0.045, 0.16, 6]} />
              <meshStandardMaterial color={pieceSet === 'crusader' || pieceSet === 'clockwork' ? accentColor : mainColor} metalness={0.65} roughness={0.25} />
            </mesh>
            <mesh position={[0.07, 1.0, 0.01]} rotation={[0.2, 0, -0.18]} castShadow>
              <coneGeometry args={[0.045, 0.16, 6]} />
              <meshStandardMaterial color={pieceSet === 'crusader' || pieceSet === 'clockwork' ? accentColor : mainColor} metalness={0.65} roughness={0.25} />
            </mesh>
            {pieceSet === 'clockwork' && (
              <mesh position={[0, 0.56, 0]} rotation={[0, Math.PI / 2, 0]}>
                <torusGeometry args={[0.16, 0.025, 6, 14]} />
                <meshStandardMaterial color={trimColor} metalness={0.85} roughness={0.2} />
              </mesh>
            )}
          </group>
        );
      }

      // --- BISHOP ---
      if (type === 'b') {
        if (pieceSet === 'shogun') {
          return (
            <group>
              {renderBase(0.34, 0.11)}
              <mesh position={[0, 0.5, 0]} castShadow>
                <cylinderGeometry args={[0.12, 0.22, 0.66, 8]} />
                <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
              </mesh>
              {/* Torii-style shrine crossbeam top */}
              <mesh position={[0, 0.96, 0]} castShadow>
                <boxGeometry args={[0.42, 0.07, 0.1]} />
                <meshStandardMaterial color={accentColor} metalness={0.78} roughness={0.2} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity} />
              </mesh>
              <mesh position={[0, 1.08, 0]} castShadow>
                <boxGeometry args={[0.5, 0.06, 0.12]} />
                <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} />
              </mesh>
            </group>
          );
        }
        if (pieceSet === 'pharaoh') {
          // Solar Staff / Ankh Priest
          return (
            <group>
              {renderBase(0.34, 0.11)}
              <mesh position={[0, 0.52, 0]} castShadow>
                <cylinderGeometry args={[0.11, 0.22, 0.7, 8]} />
                <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
              </mesh>
              <mesh position={[0, 0.94, 0]} castShadow>
                <boxGeometry args={[0.28, 0.06, 0.06]} />
                <meshStandardMaterial color={accentColor} metalness={0.85} roughness={0.18} />
              </mesh>
              <mesh position={[0, 1.08, 0]} castShadow>
                <torusGeometry args={[0.11, 0.032, 8, 20]} />
                <meshStandardMaterial color={accentColor} metalness={0.85} roughness={0.18} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity} />
              </mesh>
            </group>
          );
        }
        if (isGlowingSet) {
          return (
            <group>
              {renderBase(0.34, 0.1)}
              <mesh position={[0, 0.56, 0]} castShadow>
                <coneGeometry args={[0.2, 0.82, pieceSet === 'eldritch' ? 5 : 6]} />
                <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} flatShading emissive={emissive} emissiveIntensity={emissiveIntensity} />
              </mesh>
              <mesh position={[0, 0.92, 0]} rotation={[0.5, 0.4, 0]}>
                <torusGeometry args={[0.22, 0.026, 8, 22]} />
                <meshStandardMaterial color={glowTint} emissive={glowTint} emissiveIntensity={0.95} />
              </mesh>
              <mesh position={[0, 1.09, 0]} castShadow>
                <octahedronGeometry args={[0.11, 0]} />
                <meshStandardMaterial color={glowTint} emissive={glowTint} emissiveIntensity={0.95} />
              </mesh>
            </group>
          );
        }
        return (
          <group>
            {renderBase(0.34, 0.12)}
            <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.11, 0.22, 0.62, 18]} />
              <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
            </mesh>
            <mesh position={[0, 0.78, 0]} castShadow>
              <cylinderGeometry args={[0.18, 0.14, 0.08, 16]} />
              <meshStandardMaterial color={accentColor} metalness={0.65} roughness={0.24} />
            </mesh>
            <mesh position={[0, 0.96, 0]} castShadow>
              <sphereGeometry args={[0.16, 16, 16]} />
              <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
            </mesh>
            <mesh position={[0, 1.08, 0]} castShadow>
              <coneGeometry args={[0.12, 0.22, 14]} />
              <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
            </mesh>
            <mesh position={[0, 0.98, -0.13]} rotation={[0.35, 0, 0]}>
              <boxGeometry args={[0.04, 0.2, 0.05]} />
              <meshStandardMaterial color={accentColor} metalness={0.75} roughness={0.2} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity} />
            </mesh>
            <mesh position={[0, 1.2, 0]} castShadow>
              <sphereGeometry args={[0.055, 12, 12]} />
              <meshStandardMaterial color={accentColor} metalness={0.75} roughness={0.2} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity} />
            </mesh>
          </group>
        );
      }

      // --- QUEEN ---
      if (type === 'q') {
        if (pieceSet === 'shogun') {
          return (
            <group>
              {renderBase(0.37, 0.12)}
              <mesh position={[0, 0.56, 0]} castShadow>
                <cylinderGeometry args={[0.14, 0.26, 0.78, 8]} />
                <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
              </mesh>
              {/* Fan-crested Empress Crown */}
              <mesh position={[0, 1.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.24, 0.032, 8, 20]} />
                <meshStandardMaterial color={accentColor} metalness={0.82} roughness={0.2} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity} />
              </mesh>
              {[-0.18, 0, 0.18].map((x, idx) => (
                <mesh key={idx} position={[x, 1.22, -0.02]} rotation={[0, 0, -x * 2]} castShadow>
                  <boxGeometry args={[0.06, 0.26, 0.04]} />
                  <meshStandardMaterial color={accentColor} metalness={0.85} roughness={0.18} />
                </mesh>
              ))}
            </group>
          );
        }
        if (pieceSet === 'pharaoh') {
          // Winged Solar Disk Queen
          return (
            <group>
              {renderBase(0.37, 0.12)}
              <mesh position={[0, 0.56, 0]} castShadow>
                <cylinderGeometry args={[0.14, 0.25, 0.78, 8]} />
                <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
              </mesh>
              {/* Horned Solar Cradle */}
              <mesh position={[0, 1.14, 0]} rotation={[0, 0, Math.PI]} castShadow>
                <torusGeometry args={[0.2, 0.032, 8, 20, Math.PI]} />
                <meshStandardMaterial color={accentColor} metalness={0.85} roughness={0.18} />
              </mesh>
              {/* Blazing Sun Sphere */}
              <mesh position={[0, 1.22, 0]} castShadow>
                <sphereGeometry args={[0.13, 16, 16]} />
                <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={0.65} metalness={0.6} roughness={0.2} />
              </mesh>
            </group>
          );
        }
        if (isGlowingSet) {
          return (
            <group>
              {renderBase(0.37, 0.11)}
              <mesh position={[0, 0.62, 0]} castShadow>
                <cylinderGeometry args={[0.12, 0.25, 0.88, 8]} />
                <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} flatShading emissive={emissive} emissiveIntensity={emissiveIntensity} />
              </mesh>
              <mesh position={[0, 1.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.26, 0.028, 10, 24]} />
                <meshStandardMaterial color={glowTint} emissive={glowTint} emissiveIntensity={0.95} />
              </mesh>
              <mesh position={[0, 1.12, 0]} rotation={[0.6, 0.6, 0]}>
                <torusGeometry args={[0.21, 0.022, 8, 22]} />
                <meshStandardMaterial color={trimColor} emissive={glowTint} emissiveIntensity={0.55} />
              </mesh>
              <mesh position={[0, 1.29, 0]} castShadow>
                <octahedronGeometry args={[0.14, 0]} />
                <meshStandardMaterial color={glowTint} emissive={glowTint} emissiveIntensity={1.0} />
              </mesh>
            </group>
          );
        }
        return (
          <group>
            {renderBase(0.37, 0.13)}
            <mesh position={[0, 0.54, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.13, 0.25, 0.74, 20]} />
              <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
            </mesh>
            <mesh position={[0, 0.92, 0]} castShadow>
              <cylinderGeometry args={[0.22, 0.15, 0.1, 20]} />
              <meshStandardMaterial color={accentColor} metalness={0.7} roughness={0.22} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity} />
            </mesh>
            <mesh position={[0, 1.07, 0]} castShadow>
              <cylinderGeometry args={[0.25, 0.16, 0.22, 16]} />
              <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
            </mesh>
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const ang = (i / 6) * Math.PI * 2;
              return (
                <mesh key={i} position={[Math.cos(ang) * 0.21, 1.22, Math.sin(ang) * 0.21]} castShadow>
                  {pieceSet === 'crusader' ? (
                    <coneGeometry args={[0.045, 0.15, 5]} />
                  ) : (
                    <sphereGeometry args={[0.045, 10, 10]} />
                  )}
                  <meshStandardMaterial color={accentColor} metalness={0.75} roughness={0.2} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity} />
                </mesh>
              );
            })}
            <mesh position={[0, 1.28, 0]} castShadow>
              <sphereGeometry args={[0.085, 14, 14]} />
              <meshStandardMaterial color={accentColor} metalness={0.8} roughness={0.18} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity} />
            </mesh>
          </group>
        );
      }

      // --- KING ---
      if (pieceSet === 'shogun') {
        return (
          <group>
            {renderBase(0.39, 0.12)}
            <mesh position={[0, 0.6, 0]} castShadow>
              <cylinderGeometry args={[0.16, 0.28, 0.86, 8]} />
              <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
            </mesh>
            {/* Shogun Armored Kabuto Helmet */}
            <mesh position={[0, 1.14, 0]} castShadow>
              <sphereGeometry args={[0.22, 12, 10]} />
              <meshStandardMaterial color={mainColor} metalness={0.62} roughness={0.22} />
            </mesh>
            {/* Grand Crescent Maedate Horns facing -Z */}
            <mesh position={[0, 1.38, -0.1]} rotation={[0.15, 0, Math.PI]} castShadow>
              <torusGeometry args={[0.26, 0.038, 8, 20, Math.PI]} />
              <meshStandardMaterial color={accentColor} metalness={0.88} roughness={0.16} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity} />
            </mesh>
            <mesh position={[0, 1.46, -0.1]}>
              <sphereGeometry args={[0.075, 12, 12]} />
              <meshStandardMaterial color={accentColor} emissive={accentEmissive} emissiveIntensity={0.6} />
            </mesh>
          </group>
        );
      }
      if (pieceSet === 'pharaoh') {
        return (
          <group>
            {renderBase(0.39, 0.12)}
            <mesh position={[0, 0.62, 0]} castShadow>
              <cylinderGeometry args={[0.17, 0.28, 0.9, 6]} />
              <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
            </mesh>
            {/* Nemes Headdress Wings */}
            <mesh position={[0, 1.14, 0]} castShadow>
              <boxGeometry args={[0.48, 0.28, 0.2]} />
              <meshStandardMaterial color={accentColor} metalness={0.8} roughness={0.2} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity} />
            </mesh>
            {/* Tall Double Crown Spire */}
            <mesh position={[0, 1.44, 0]} castShadow>
              <coneGeometry args={[0.14, 0.36, 8]} />
              <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} />
            </mesh>
          </group>
        );
      }
      if (isGlowingSet) {
        return (
          <group>
            {renderBase(0.39, 0.12)}
            <mesh position={[0, 0.68, 0]} castShadow>
              <cylinderGeometry args={[0.16, 0.27, 0.98, 8]} />
              <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} flatShading emissive={emissive} emissiveIntensity={emissiveIntensity} />
            </mesh>
            <mesh position={[0, 1.22, 0]} castShadow>
              <octahedronGeometry args={[0.22, 0]} />
              <meshStandardMaterial color={glowTint} emissive={glowTint} emissiveIntensity={1.0} />
            </mesh>
            <mesh position={[0, 1.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.31, 0.03, 10, 28]} />
              <meshStandardMaterial color={trimColor} emissive={glowTint} emissiveIntensity={0.65} />
            </mesh>
            <mesh position={[0, 1.5, 0]} castShadow>
              <boxGeometry args={[0.07, 0.22, 0.07]} />
              <meshStandardMaterial color={glowTint} emissive={glowTint} emissiveIntensity={1.0} />
            </mesh>
          </group>
        );
      }

      return (
        <group>
          {renderBase(0.39, 0.14)}
          <mesh position={[0, 0.58, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.15, 0.27, 0.82, 20]} />
            <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
          </mesh>
          <mesh position={[0, 1.0, 0]} castShadow>
            <cylinderGeometry args={[0.24, 0.17, 0.1, 20]} />
            <meshStandardMaterial color={accentColor} metalness={0.75} roughness={0.22} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity} />
          </mesh>
          <mesh position={[0, 1.16, 0]} castShadow>
            <cylinderGeometry args={[0.24, 0.18, 0.24, 16]} />
            <meshStandardMaterial color={mainColor} metalness={metalness} roughness={roughness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
          </mesh>
          <mesh position={[0, 1.28, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.22, 0.032, 8, 20]} />
            <meshStandardMaterial color={accentColor} metalness={0.8} roughness={0.2} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity} />
          </mesh>
          <mesh position={[0, 1.44, 0]} castShadow>
            <boxGeometry args={[0.07, 0.24, 0.07]} />
            <meshStandardMaterial color={accentColor} metalness={0.85} roughness={0.18} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity} />
          </mesh>
          <mesh position={[0, 1.47, 0]} castShadow>
            <boxGeometry args={[0.2, 0.065, 0.065]} />
            <meshStandardMaterial color={accentColor} metalness={0.85} roughness={0.18} emissive={accentEmissive} emissiveIntensity={accentEmissiveIntensity} />
          </mesh>
        </group>
      );
    };

    return (
      <group
        ref={ref}
        position={position}
        rotation={rotation}
        onClick={onClick}
        onPointerOver={onPointerOver}
        onPointerOut={onPointerOut}>
        {renderBody()}
      </group>
    );
  }),
);
