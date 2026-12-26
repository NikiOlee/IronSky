import * as THREE from 'three';
import { getSilver, setSilver } from './economy';
import { getTankSpec } from './tanks';

export type SkinPattern =
  | 'woodland'
  | 'splinter'
  | 'digital'
  | 'stripes'
  | 'urban'
  | 'desert'
  | 'bee';

export interface TankSkinDef {
  id: string;
  nameKey: string;
  priceSilver: number;
  /** Empty array + secret=true means universal once unlocked; empty + default means free universal */
  tanks: readonly string[];
  pattern: SkinPattern;
  colors: readonly [string, string, string];
  swatchHex: string;
  tint: readonly [number, number, number];
  repeat?: number;
  angleDeg?: number;
  roughness?: number;
  metalness?: number;
  seed: number;
  secret?: boolean;
  isDefault?: boolean;
}

export const BEE_SKIN_ID = 'bee';
export const DEFAULT_SKIN_ID = 'default';
export const BEE_BAN_DURATION_MS = 5 * 60 * 1000;
export const BEE_MUTE_DURATION_MS = 10 * 60 * 1000;

export const SKIN_CATALOG: readonly TankSkinDef[] = [
  // Universal factory skin
  {
    id: DEFAULT_SKIN_ID,
    nameKey: 'skin_default',
    priceSilver: 0,
    tanks: [],
    pattern: 'woodland',
    colors: ['#5b6647', '#4a5439', '#6c7756'],
    swatchHex: '#5b6647',
    tint: [1, 1, 1],
    seed: 1,
    isDefault: true,
  },

  // Universal SECRET skin — hidden everywhere until unlocked by respecting the bee
  {
    id: BEE_SKIN_ID,
    nameKey: 'skin_bee',
    priceSilver: 0,
    tanks: [],
    pattern: 'bee',
    colors: ['#f5c518', '#151517', '#d8a20b'],
    swatchHex: '#f5c518',
    tint: [0.96, 0.77, 0.1],
    repeat: 0.55,
    angleDeg: -32,
    seed: 777,
    secret: true,
  },

  // --- Shared family skins (partial overlap, never identical full sets) ---
  {
    id: 'fam_taiga_moss',
    nameKey: 'skin_fam_taiga_moss',
    priceSilver: 350,
    tanks: ['t55', 't62m', 't72b3', 'bmpt_terminator'],
    pattern: 'woodland',
    colors: ['#3d5232', '#263420', '#635d42'],
    swatchHex: '#3d5232',
    tint: [0.38, 0.48, 0.32],
    seed: 101,
  },
  {
    id: 'fam_north_shard',
    nameKey: 'skin_fam_north_shard',
    priceSilver: 520,
    tanks: ['t72b3', 't90m', 't14armata'],
    pattern: 'splinter',
    colors: ['#cfd8df', '#5c6b73', '#2d373d'],
    swatchHex: '#94a5b0',
    tint: [0.76, 0.81, 0.85],
    seed: 102,
  },
  {
    id: 'fam_steppe_sand',
    nameKey: 'skin_fam_steppe_sand',
    priceSilver: 420,
    tanks: ['t62m', 't90m', 'ztz96a', 'type10', 'bmpt_terminator'],
    pattern: 'desert',
    colors: ['#b59c6f', '#8d744d', '#d1bd93'],
    swatchHex: '#b59c6f',
    tint: [0.78, 0.68, 0.5],
    seed: 103,
  },
  {
    id: 'fam_canyon',
    nameKey: 'skin_fam_canyon',
    priceSilver: 420,
    tanks: ['m60a3', 'm1a1', 'm50ontos'],
    pattern: 'desert',
    colors: ['#b37e56', '#7a4d32', '#d2a679'],
    swatchHex: '#b37e56',
    tint: [0.76, 0.54, 0.38],
    seed: 104,
  },
  {
    id: 'fam_desert_shield',
    nameKey: 'skin_fam_desert_shield',
    priceSilver: 580,
    tanks: ['m1a1', 'm1a2sep', 'm1a2sepv3', 'm50ontos'],
    pattern: 'digital',
    colors: ['#cbb78c', '#a38c60', '#705f3d'],
    swatchHex: '#cbb78c',
    tint: [0.82, 0.74, 0.56],
    seed: 105,
  },
  {
    id: 'fam_nato_tritone',
    nameKey: 'skin_fam_nato_tritone',
    priceSilver: 480,
    tanks: ['m60a3', 'm1a2sep', 'type10', 'kf51panther', 'wiesel1a4', 'm50ontos', 'vt1_2'],
    pattern: 'woodland',
    colors: ['#4a5a3a', '#6b472f', '#212321'],
    swatchHex: '#4a5a3a',
    tint: [0.42, 0.45, 0.35],
    seed: 106,
  },
  {
    id: 'fam_alpine_shard',
    nameKey: 'skin_fam_alpine_shard',
    priceSilver: 560,
    tanks: ['leopard2a4', 'leopard2a7v', 'type10', 'kf51panther', 'wiesel1a4', 'strv103c', 'vt1_2'],
    pattern: 'splinter',
    colors: ['#dde4e8', '#7e8c96', '#3a464f'],
    swatchHex: '#9ba9b3',
    tint: [0.78, 0.82, 0.86],
    seed: 107,
  },
  {
    id: 'fam_urban_concrete',
    nameKey: 'skin_fam_urban_concrete',
    priceSilver: 540,
    tanks: ['leclerc', 'k2', 'type10', 'kf51panther', 'wiesel1a4', 'strv103c', 'bmpt_terminator'],
    pattern: 'urban',
    colors: ['#7a8288', '#4d5459', '#aeb6bc'],
    swatchHex: '#7a8288',
    tint: [0.62, 0.65, 0.68],
    seed: 108,
  },
  {
    id: 'fam_sandstorm',
    nameKey: 'skin_fam_sandstorm',
    priceSilver: 520,
    tanks: ['merkava4', 'challenger2', 'kf51panther', 'vt1_2'],
    pattern: 'desert',
    colors: ['#c9ab78', '#997c52', '#e0caa0'],
    swatchHex: '#c9ab78',
    tint: [0.8, 0.7, 0.52],
    seed: 109,
  },
  {
    id: 'fam_forest_ambush',
    nameKey: 'skin_fam_forest_ambush',
    priceSilver: 360,
    tanks: ['pt_sau', 'marder_ii', 'archer', 'wiesel1a4', 'strv103c'],
    pattern: 'woodland',
    colors: ['#465532', '#6e5231', '#262e1e'],
    swatchHex: '#465532',
    tint: [0.42, 0.48, 0.3],
    seed: 110,
  },
  {
    id: 'fam_battery_camo',
    nameKey: 'skin_fam_battery_camo',
    priceSilver: 450,
    tanks: ['su14_2', 'm109a6_paladin', 'gct_auf1', 'koalitsiya_sv', 'm50ontos', 'vt1_2'],
    pattern: 'splinter',
    colors: ['#56614d', '#756648', '#2f342b'],
    swatchHex: '#56614d',
    tint: [0.48, 0.51, 0.42],
    seed: 111,
  },
  {
    id: 'fam_winter_battery',
    nameKey: 'skin_fam_winter_battery',
    priceSilver: 390,
    tanks: ['katyusha', 'su14_2', 'pt_sau', 'strv103c', 'bmpt_terminator'],
    pattern: 'splinter',
    colors: ['#e2e7ea', '#8a9399', '#485054'],
    swatchHex: '#cbd3d8',
    tint: [0.82, 0.85, 0.88],
    seed: 112,
  },

  // --- Unique skins: Soviet / RU MBTs ---
  { id: 't55_parade', nameKey: 'skin_t55_parade', priceSilver: 450, tanks: ['t55'], pattern: 'stripes', colors: ['#3e5633', '#d9a441', '#2a3a22'], swatchHex: '#3e5633', tint: [0.45, 0.52, 0.3], seed: 201 },
  { id: 't55_red_clay', nameKey: 'skin_t55_red_clay', priceSilver: 520, tanks: ['t55'], pattern: 'desert', colors: ['#8e523a', '#5f3424', '#b87a5b'], swatchHex: '#8e523a', tint: [0.65, 0.42, 0.32], seed: 202 },
  { id: 't62m_afghan', nameKey: 'skin_t62m_afghan', priceSilver: 490, tanks: ['t62m'], pattern: 'digital', colors: ['#9b8358', '#6e5838', '#423626'], swatchHex: '#9b8358', tint: [0.68, 0.58, 0.4], seed: 203 },
  { id: 't62m_slate', nameKey: 'skin_t62m_slate', priceSilver: 560, tanks: ['t62m'], pattern: 'urban', colors: ['#4a535a', '#2c3237', '#737d85'], swatchHex: '#4a535a', tint: [0.45, 0.49, 0.52], seed: 204 },
  { id: 't72b3_biathlon', nameKey: 'skin_t72b3_biathlon', priceSilver: 680, tanks: ['t72b3'], pattern: 'stripes', colors: ['#b52a2a', '#2b2d30', '#e5e7ea'], swatchHex: '#b52a2a', tint: [0.75, 0.3, 0.3], seed: 205 },
  { id: 't72b3_night', nameKey: 'skin_t72b3_night', priceSilver: 640, tanks: ['t72b3'], pattern: 'digital', colors: ['#23272c', '#374049', '#14171a'], swatchHex: '#23272c', tint: [0.24, 0.27, 0.31], seed: 206 },
  { id: 't90m_shadow', nameKey: 'skin_t90m_shadow', priceSilver: 760, tanks: ['t90m'], pattern: 'digital', colors: ['#2d352e', '#1a201b', '#56614f'], swatchHex: '#2d352e', tint: [0.3, 0.36, 0.3], seed: 207 },
  { id: 't90m_amber_guard', nameKey: 'skin_t90m_amber_guard', priceSilver: 820, tanks: ['t90m'], pattern: 'stripes', colors: ['#2f3338', '#e08e26', '#181a1d'], swatchHex: '#e08e26', tint: [0.55, 0.45, 0.28], seed: 208 },
  { id: 't14_stealth', nameKey: 'skin_t14_stealth', priceSilver: 950, tanks: ['t14armata'], pattern: 'urban', colors: ['#282d33', '#3f4750', '#16191d'], swatchHex: '#282d33', tint: [0.28, 0.31, 0.35], seed: 209 },
  { id: 't14_crimson_line', nameKey: 'skin_t14_crimson_line', priceSilver: 1050, tanks: ['t14armata'], pattern: 'splinter', colors: ['#1f2328', '#8f2424', '#505760'], swatchHex: '#8f2424', tint: [0.46, 0.28, 0.3], seed: 210 },

  // --- Unique skins: US MBTs ---
  { id: 'm60_merdc', nameKey: 'skin_m60_merdc', priceSilver: 460, tanks: ['m60a3'], pattern: 'woodland', colors: ['#52613b', '#8e7c58', '#22241f'], swatchHex: '#52613b', tint: [0.48, 0.52, 0.38], seed: 211 },
  { id: 'm60_iron_dust', nameKey: 'skin_m60_iron_dust', priceSilver: 520, tanks: ['m60a3'], pattern: 'urban', colors: ['#625d54', '#3c3932', '#8f8779'], swatchHex: '#625d54', tint: [0.52, 0.49, 0.44], seed: 212 },
  { id: 'm1a1_frost_hawk', nameKey: 'skin_m1a1_frost_hawk', priceSilver: 640, tanks: ['m1a1'], pattern: 'splinter', colors: ['#d8e0e6', '#697886', '#2c353d'], swatchHex: '#a8b7c4', tint: [0.76, 0.81, 0.86], seed: 213 },
  { id: 'm1a1_tiger', nameKey: 'skin_m1a1_tiger', priceSilver: 720, tanks: ['m1a1'], pattern: 'stripes', colors: ['#b08a57', '#4a3822', '#d4b483'], swatchHex: '#b08a57', tint: [0.74, 0.6, 0.4], seed: 214 },
  { id: 'm1a2sep_city', nameKey: 'skin_m1a2sep_city', priceSilver: 790, tanks: ['m1a2sep'], pattern: 'urban', colors: ['#5d6770', '#384047', '#9aa5ad'], swatchHex: '#5d6770', tint: [0.5, 0.54, 0.58], seed: 215 },
  { id: 'm1a2sep_ranger', nameKey: 'skin_m1a2sep_ranger', priceSilver: 840, tanks: ['m1a2sep'], pattern: 'digital', colors: ['#3d4a35', '#687355', '#21261c'], swatchHex: '#3d4a35', tint: [0.38, 0.44, 0.34], seed: 216 },
  { id: 'm1a2sepv3_obsidian', nameKey: 'skin_m1a2sepv3_obsidian', priceSilver: 980, tanks: ['m1a2sepv3'], pattern: 'digital', colors: ['#1f2328', '#3c4147', '#c28b30'], swatchHex: '#2f343a', tint: [0.36, 0.35, 0.34], seed: 217 },
  { id: 'm1a2sepv3_arctic', nameKey: 'skin_m1a2sepv3_arctic', priceSilver: 920, tanks: ['m1a2sepv3'], pattern: 'splinter', colors: ['#eef2f5', '#8f9ea8', '#323c42'], swatchHex: '#cfd8de', tint: [0.84, 0.87, 0.9], seed: 218 },

  // --- Unique skins: German MBTs ---
  { id: 'leo2a4_black_forest', nameKey: 'skin_leo2a4_black_forest', priceSilver: 620, tanks: ['leopard2a4'], pattern: 'woodland', colors: ['#28362a', '#4d3b2b', '#171c18'], swatchHex: '#28362a', tint: [0.3, 0.36, 0.28], seed: 219 },
  { id: 'leo2a4_north_coast', nameKey: 'skin_leo2a4_north_coast', priceSilver: 680, tanks: ['leopard2a4'], pattern: 'urban', colors: ['#4a5e6b', '#2b3942', '#7e93a1'], swatchHex: '#4a5e6b', tint: [0.46, 0.56, 0.62], seed: 220 },
  { id: 'leo2a7v_phantom', nameKey: 'skin_leo2a7v_phantom', priceSilver: 940, tanks: ['leopard2a7v'], pattern: 'digital', colors: ['#2e3439', '#525b61', '#1a1d20'], swatchHex: '#3f474d', tint: [0.36, 0.4, 0.43], seed: 221 },
  { id: 'leo2a7v_polar_fox', nameKey: 'skin_leo2a7v_polar_fox', priceSilver: 980, tanks: ['leopard2a7v'], pattern: 'stripes', colors: ['#e5eaee', '#5c6a73', '#232a2e'], swatchHex: '#c8d2d9', tint: [0.8, 0.84, 0.88], seed: 222 },
  { id: 'kf51_rheinmetall_dig', nameKey: 'skin_kf51_rheinmetall_dig', priceSilver: 1120, tanks: ['kf51panther'], pattern: 'digital', colors: ['#2d3430', '#99a365', '#181d1a'], swatchHex: '#596342', tint: [0.46, 0.5, 0.36], seed: 249 },
  { id: 'kf51_obsidian_gold', nameKey: 'skin_kf51_obsidian_gold', priceSilver: 1180, tanks: ['kf51panther'], pattern: 'splinter', colors: ['#1d2126', '#d49a2a', '#444b54'], swatchHex: '#d49a2a', tint: [0.46, 0.39, 0.25], seed: 250 },

  // --- Unique skins: Other MBTs ---
  { id: 'ztz96a_jade', nameKey: 'skin_ztz96a_jade', priceSilver: 620, tanks: ['ztz96a'], pattern: 'digital', colors: ['#2f5a47', '#4a7a5c', '#1c3329'], swatchHex: '#2f5a47', tint: [0.35, 0.54, 0.44], seed: 223 },
  { id: 'ztz96a_gobi', nameKey: 'skin_ztz96a_gobi', priceSilver: 660, tanks: ['ztz96a'], pattern: 'desert', colors: ['#c19a66', '#8a6940', '#dfbe8f'], swatchHex: '#c19a66', tint: [0.78, 0.64, 0.45], seed: 224 },
  { id: 'merkava4_negev', nameKey: 'skin_merkava4_negev', priceSilver: 760, tanks: ['merkava4'], pattern: 'urban', colors: ['#7d7463', '#524b3f', '#a69d8b'], swatchHex: '#7d7463', tint: [0.6, 0.56, 0.48], seed: 225 },
  { id: 'merkava4_golan', nameKey: 'skin_merkava4_golan', priceSilver: 810, tanks: ['merkava4'], pattern: 'digital', colors: ['#4a5043', '#6e725c', '#292d25'], swatchHex: '#4a5043', tint: [0.44, 0.47, 0.4], seed: 226 },
  { id: 'challenger2_highland', nameKey: 'skin_challenger2_highland', priceSilver: 740, tanks: ['challenger2'], pattern: 'woodland', colors: ['#3c5442', '#5b4c39', '#222b23'], swatchHex: '#3c5442', tint: [0.4, 0.48, 0.38], seed: 227 },
  { id: 'challenger2_berlin', nameKey: 'skin_challenger2_berlin', priceSilver: 840, tanks: ['challenger2'], pattern: 'urban', colors: ['#6c7275', '#d6dad9', '#3a4a57'], swatchHex: '#6c7275', tint: [0.62, 0.65, 0.68], seed: 228 },
  { id: 'leclerc_azur', nameKey: 'skin_leclerc_azur', priceSilver: 860, tanks: ['leclerc'], pattern: 'digital', colors: ['#3d5c70', '#607f91', '#21313c'], swatchHex: '#3d5c70', tint: [0.44, 0.56, 0.65], seed: 229 },
  { id: 'leclerc_tricolor', nameKey: 'skin_leclerc_tricolor', priceSilver: 900, tanks: ['leclerc'], pattern: 'stripes', colors: ['#2b4c7e', '#d6d6d6', '#9e2a2b'], swatchHex: '#2b4c7e', tint: [0.58, 0.58, 0.65], seed: 230 },
  { id: 'k2_hanok', nameKey: 'skin_k2_hanok', priceSilver: 880, tanks: ['k2'], pattern: 'splinter', colors: ['#4a5d4a', '#7c6f52', '#262b26'], swatchHex: '#4a5d4a', tint: [0.48, 0.52, 0.44], seed: 231 },
  { id: 'k2_panther_night', nameKey: 'skin_k2_panther_night', priceSilver: 960, tanks: ['k2'], pattern: 'stripes', colors: ['#1d2228', '#3c4b59', '#6e8499'], swatchHex: '#2d3a46', tint: [0.35, 0.42, 0.48], seed: 232 },
  { id: 'type10_fuji_digital', nameKey: 'skin_type10_fuji_digital', priceSilver: 920, tanks: ['type10'], pattern: 'digital', colors: ['#485649', '#7b8378', '#262f28'], swatchHex: '#485649', tint: [0.42, 0.48, 0.41], seed: 251 },
  { id: 'type10_sakura_steel', nameKey: 'skin_type10_sakura_steel', priceSilver: 980, tanks: ['type10'], pattern: 'stripes', colors: ['#2c3138', '#c4495a', '#d7dde2'], swatchHex: '#c4495a', tint: [0.64, 0.38, 0.42], seed: 252 },
  // --- Unique skins: Unusual vehicles pack ---
  { id: 'wiesel_flea_amber', nameKey: 'skin_wiesel_flea_amber', priceSilver: 360, tanks: ['wiesel1a4'], pattern: 'stripes', colors: ['#2a2f26', '#e08e26', '#4c5442'], swatchHex: '#e08e26', tint: [0.6, 0.5, 0.32], seed: 253 },
  { id: 'wiesel_desert_fox', nameKey: 'skin_wiesel_desert_fox', priceSilver: 340, tanks: ['wiesel1a4'], pattern: 'desert', colors: ['#bfa371', '#876d44', '#e0cba1'], swatchHex: '#bfa371', tint: [0.78, 0.67, 0.49], seed: 254 },
  { id: 'ontos_vietnam_olive', nameKey: 'skin_ontos_vietnam_olive', priceSilver: 390, tanks: ['m50ontos'], pattern: 'woodland', colors: ['#4d5738', '#303622', '#7d754c'], swatchHex: '#4d5738', tint: [0.46, 0.5, 0.34], seed: 255 },
  { id: 'ontos_hotrod_flame', nameKey: 'skin_ontos_hotrod_flame', priceSilver: 450, tanks: ['m50ontos'], pattern: 'stripes', colors: ['#22252a', '#d9532f', '#f0a830'], swatchHex: '#d9532f', tint: [0.68, 0.42, 0.3], seed: 256 },
  { id: 'strv103_m90_splinter', nameKey: 'skin_strv103_m90_splinter', priceSilver: 760, tanks: ['strv103c'], pattern: 'splinter', colors: ['#4f613d', '#2b3626', '#7b8064'], swatchHex: '#4f613d', tint: [0.46, 0.52, 0.36], seed: 257 },
  { id: 'strv103_nordic_ice', nameKey: 'skin_strv103_nordic_ice', priceSilver: 790, tanks: ['strv103c'], pattern: 'splinter', colors: ['#e7edf2', '#6d8294', '#2d3a45'], swatchHex: '#c2d1de', tint: [0.8, 0.85, 0.9], seed: 258 },
  { id: 'bmpt_urban_hunter', nameKey: 'skin_bmpt_urban_hunter', priceSilver: 880, tanks: ['bmpt_terminator'], pattern: 'digital', colors: ['#3c4146', '#707880', '#1f2326'], swatchHex: '#596168', tint: [0.48, 0.51, 0.54], seed: 259 },
  { id: 'bmpt_amber_viper', nameKey: 'skin_bmpt_amber_viper', priceSilver: 940, tanks: ['bmpt_terminator'], pattern: 'stripes', colors: ['#202326', '#d88c24', '#555c63'], swatchHex: '#d88c24', tint: [0.6, 0.48, 0.28], seed: 260 },
  { id: 'vt12_testbed_grey', nameKey: 'skin_vt12_testbed_grey', priceSilver: 960, tanks: ['vt1_2'], pattern: 'urban', colors: ['#60666c', '#3c4045', '#9ba3ab'], swatchHex: '#60666c', tint: [0.56, 0.58, 0.61], seed: 261 },
  { id: 'vt12_twin_striker', nameKey: 'skin_vt12_twin_striker', priceSilver: 1020, tanks: ['vt1_2'], pattern: 'splinter', colors: ['#1f2428', '#c43e2b', '#e6e8ea'], swatchHex: '#c43e2b', tint: [0.62, 0.36, 0.34], seed: 262 },

  // --- Unique skins: TDs / SPGs / Artillery ---
  { id: 'pt_sau_reed', nameKey: 'skin_pt_sau_reed', priceSilver: 380, tanks: ['pt_sau'], pattern: 'stripes', colors: ['#58643a', '#8c804e', '#2f3621'], swatchHex: '#58643a', tint: [0.52, 0.55, 0.36], seed: 233 },
  { id: 'pt_sau_ash', nameKey: 'skin_pt_sau_ash', priceSilver: 440, tanks: ['pt_sau'], pattern: 'urban', colors: ['#55595c', '#34373a', '#80858a'], swatchHex: '#55595c', tint: [0.48, 0.5, 0.52], seed: 234 },
  { id: 'marder_dunkelgelb', nameKey: 'skin_marder_dunkelgelb', priceSilver: 380, tanks: ['marder_ii'], pattern: 'woodland', colors: ['#a69258', '#5e432d', '#3e4e32'], swatchHex: '#a69258', tint: [0.68, 0.6, 0.42], seed: 235 },
  { id: 'marder_frost', nameKey: 'skin_marder_frost', priceSilver: 460, tanks: ['marder_ii'], pattern: 'splinter', colors: ['#d8dfe3', '#525c61', '#7d878c'], swatchHex: '#bac3c9', tint: [0.78, 0.81, 0.84], seed: 236 },
  { id: 'su14_siege', nameKey: 'skin_su14_siege', priceSilver: 520, tanks: ['su14_2'], pattern: 'urban', colors: ['#5c4c40', '#382e27', '#8c7665'], swatchHex: '#5c4c40', tint: [0.5, 0.43, 0.38], seed: 237 },
  { id: 'su14_red_star', nameKey: 'skin_su14_red_star', priceSilver: 590, tanks: ['su14_2'], pattern: 'stripes', colors: ['#3f4a37', '#8f2924', '#242b20'], swatchHex: '#8f2924', tint: [0.52, 0.36, 0.3], seed: 238 },
  { id: 'paladin_cobalt', nameKey: 'skin_paladin_cobalt', priceSilver: 680, tanks: ['m109a6_paladin'], pattern: 'digital', colors: ['#3a5068', '#5c7691', '#212d3a'], swatchHex: '#3a5068', tint: [0.44, 0.54, 0.66], seed: 239 },
  { id: 'paladin_mesa', nameKey: 'skin_paladin_mesa', priceSilver: 640, tanks: ['m109a6_paladin'], pattern: 'desert', colors: ['#c48c5a', '#8f5d38', '#e0b384'], swatchHex: '#c48c5a', tint: [0.78, 0.58, 0.4], seed: 240 },
  { id: 'gct_mistral', nameKey: 'skin_gct_mistral', priceSilver: 690, tanks: ['gct_auf1'], pattern: 'splinter', colors: ['#4a6375', '#b8c4cc', '#293742'], swatchHex: '#4a6375', tint: [0.54, 0.63, 0.7], seed: 241 },
  { id: 'gct_sahel', nameKey: 'skin_gct_sahel', priceSilver: 620, tanks: ['gct_auf1'], pattern: 'desert', colors: ['#bd9c68', '#7d5f3a', '#d9bf91'], swatchHex: '#bd9c68', tint: [0.76, 0.64, 0.46], seed: 242 },
  { id: 'koal_sunset', nameKey: 'skin_koal_sunset', priceSilver: 860, tanks: ['koalitsiya_sv'], pattern: 'stripes', colors: ['#2b2e33', '#b84b2c', '#e08e26'], swatchHex: '#b84b2c', tint: [0.68, 0.42, 0.3], seed: 243 },
  { id: 'koal_taiga_dig', nameKey: 'skin_koal_taiga_dig', priceSilver: 790, tanks: ['koalitsiya_sv'], pattern: 'digital', colors: ['#354a36', '#5c6e4e', '#1e281e'], swatchHex: '#354a36', tint: [0.38, 0.46, 0.35], seed: 244 },
  { id: 'archer_fjord', nameKey: 'skin_archer_fjord', priceSilver: 640, tanks: ['archer'], pattern: 'splinter', colors: ['#36505e', '#7692a1', '#d6e2e8'], swatchHex: '#507285', tint: [0.54, 0.66, 0.74], seed: 245 },
  { id: 'archer_heather', nameKey: 'skin_archer_heather', priceSilver: 680, tanks: ['archer'], pattern: 'woodland', colors: ['#5b4b5c', '#3d4f3f', '#282529'], swatchHex: '#5b4b5c', tint: [0.48, 0.44, 0.49], seed: 246 },
  { id: 'katyusha_guards', nameKey: 'skin_katyusha_guards', priceSilver: 490, tanks: ['katyusha'], pattern: 'stripes', colors: ['#3b4f32', '#c9302c', '#e6b84c'], swatchHex: '#c9302c', tint: [0.68, 0.4, 0.3], seed: 247 },
  { id: 'katyusha_charcoal', nameKey: 'skin_katyusha_charcoal', priceSilver: 420, tanks: ['katyusha'], pattern: 'urban', colors: ['#363a3e', '#555b61', '#1d1f22'], swatchHex: '#363a3e', tint: [0.35, 0.37, 0.4], seed: 248 },
];

const SKIN_MAP = new Map<string, TankSkinDef>(SKIN_CATALOG.map((s) => [s.id, s]));

export function getSkinDef(skinId: string): TankSkinDef {
  return SKIN_MAP.get(skinId) ?? SKIN_CATALOG[0];
}

export function isValidSkinId(skinId: string): boolean {
  return SKIN_MAP.has(skinId);
}

export function isSkinAllowedForTank(skinId: string, tankId: string): boolean {
  const def = SKIN_MAP.get(skinId);
  if (!def) return false;
  if (def.isDefault || def.secret) return true;
  return def.tanks.includes(tankId);
}

const SKINS_STORAGE_KEY = 'ironsky.skins.v1';

interface StoredSkinState {
  ownedSkins: string[];
  equippedSkins: Record<string, string>;
  beeQuestionAnswered: boolean;
  tempBannedUntilMs: number;
  tempMutedUntilMs: number;
}

const DEFAULT_STATE: StoredSkinState = {
  ownedSkins: [DEFAULT_SKIN_ID],
  equippedSkins: {},
  beeQuestionAnswered: false,
  tempBannedUntilMs: 0,
  tempMutedUntilMs: 0,
};

let memoryState: StoredSkinState = { ...DEFAULT_STATE, ownedSkins: [DEFAULT_SKIN_ID], equippedSkins: {} };
let persistenceEnabled = true;
const listeners = new Set<() => void>();

export function setSkinsPersistence(enabled: boolean): void {
  persistenceEnabled = enabled;
}

function normalizeState(raw: Partial<StoredSkinState> | null | undefined): StoredSkinState {
  const ownedSet = new Set<string>([DEFAULT_SKIN_ID]);
  if (Array.isArray(raw?.ownedSkins)) {
    for (const id of raw.ownedSkins) {
      if (typeof id === 'string' && SKIN_MAP.has(id)) ownedSet.add(id);
    }
  }
  const equippedSkins: Record<string, string> = {};
  if (raw?.equippedSkins && typeof raw.equippedSkins === 'object') {
    for (const [tk, sk] of Object.entries(raw.equippedSkins)) {
      if (typeof tk === 'string' && typeof sk === 'string' && ownedSet.has(sk) && isSkinAllowedForTank(sk, tk)) {
        equippedSkins[tk] = sk;
      }
    }
  }
  return {
    ownedSkins: Array.from(ownedSet),
    equippedSkins,
    beeQuestionAnswered: raw?.beeQuestionAnswered === true,
    tempBannedUntilMs:
      typeof raw?.tempBannedUntilMs === 'number' && Number.isFinite(raw.tempBannedUntilMs)
        ? Math.max(0, Math.floor(raw.tempBannedUntilMs))
        : 0,
    tempMutedUntilMs:
      typeof raw?.tempMutedUntilMs === 'number' && Number.isFinite(raw.tempMutedUntilMs)
        ? Math.max(0, Math.floor(raw.tempMutedUntilMs))
        : 0,
  };
}

function loadStateSilent(): StoredSkinState {
  if (!persistenceEnabled) return memoryState;
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(SKINS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredSkinState>;
        memoryState = normalizeState(parsed);
      }
    }
  } catch {
    // ignore storage errors
  }
  return memoryState;
}

function saveState(next: StoredSkinState, dispatchWindowEvent = true): void {
  const clean = normalizeState(next);
  memoryState = clean;
  if (persistenceEnabled) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(SKINS_STORAGE_KEY, JSON.stringify(clean));
      }
    } catch {
      // ignore storage errors
    }
  }
  for (const fn of listeners) fn();
  if (dispatchWindowEvent && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ironsky:skins-changed'));
  }
}

export function subscribeSkins(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function getSkinsSnapshot(): StoredSkinState {
  const st = loadStateSilent();
  return {
    ownedSkins: [...st.ownedSkins],
    equippedSkins: { ...st.equippedSkins },
    beeQuestionAnswered: st.beeQuestionAnswered,
    tempBannedUntilMs: st.tempBannedUntilMs,
    tempMutedUntilMs: st.tempMutedUntilMs,
  };
}

export function getOwnedSkins(): string[] {
  return [...loadStateSilent().ownedSkins];
}

export function isSkinOwned(skinId: string): boolean {
  if (skinId === DEFAULT_SKIN_ID) return true;
  return loadStateSilent().ownedSkins.includes(skinId);
}

/** Secret bee skin is NEVER returned unless already owned! */
export function getSkinsForTank(tankId: string): TankSkinDef[] {
  const st = loadStateSilent();
  const hasBee = st.ownedSkins.includes(BEE_SKIN_ID);
  return SKIN_CATALOG.filter((s) => {
    if (s.isDefault) return true;
    if (s.secret) return hasBee;
    return s.tanks.includes(tankId);
  });
}

export function getEquippedSkinForTank(tankId: string): string {
  const st = loadStateSilent();
  const eq = st.equippedSkins[tankId];
  if (eq && st.ownedSkins.includes(eq) && isSkinAllowedForTank(eq, tankId)) return eq;
  return DEFAULT_SKIN_ID;
}

export function hasAnsweredBeeQuestion(): boolean {
  return loadStateSilent().beeQuestionAnswered;
}

export function getLocalTempBanUntilMs(): number {
  return loadStateSilent().tempBannedUntilMs;
}

export function getLocalTempMuteUntilMs(): number {
  return loadStateSilent().tempMutedUntilMs;
}

export function hydrateSkinsFromAccount(
  ownedSkins: string[],
  equippedSkins: Record<string, string>,
  beeQuestionAnswered: boolean,
): void {
  const prev = loadStateSilent();
  saveState(
    {
      ...prev,
      ownedSkins: Array.from(new Set([DEFAULT_SKIN_ID, ...ownedSkins])),
      equippedSkins: { ...equippedSkins },
      beeQuestionAnswered: beeQuestionAnswered === true,
    },
    true,
  );
}

export function purchaseSkinLocal(skinId: string): {
  ok: boolean;
  reason?: 'invalid' | 'secret' | 'owned' | 'insufficient';
  balance: number;
} {
  const def = SKIN_MAP.get(skinId);
  const balance = getSilver();
  if (!def) return { ok: false, reason: 'invalid', balance };
  if (def.secret) return { ok: false, reason: 'secret', balance };
  const st = loadStateSilent();
  if (st.ownedSkins.includes(skinId)) return { ok: false, reason: 'owned', balance };
  if (balance < def.priceSilver) return { ok: false, reason: 'insufficient', balance };
  const nextBalance = setSilver(balance - def.priceSilver);
  saveState({
    ...st,
    ownedSkins: [...st.ownedSkins, skinId],
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ironsky:silver-changed'));
  }
  return { ok: true, balance: nextBalance };
}

export function setEquippedSkinLocal(tankId: string, skinId: string): boolean {
  const spec = getTankSpec(tankId);
  const st = loadStateSilent();
  if (!st.ownedSkins.includes(skinId) || !isSkinAllowedForTank(skinId, spec.id)) return false;
  saveState({
    ...st,
    equippedSkins: { ...st.equippedSkins, [spec.id]: skinId },
  });
  return true;
}

export function applyLocalBeeAnswer(respects: boolean, nowMs = Date.now()): {
  alreadyAnswered: boolean;
  unlockedBee: boolean;
  tempBannedUntilMs: number;
  tempMutedUntilMs: number;
} {
  const st = loadStateSilent();
  if (st.beeQuestionAnswered) {
    return {
      alreadyAnswered: true,
      unlockedBee: st.ownedSkins.includes(BEE_SKIN_ID),
      tempBannedUntilMs: st.tempBannedUntilMs,
      tempMutedUntilMs: st.tempMutedUntilMs,
    };
  }
  if (respects) {
    const owned = st.ownedSkins.includes(BEE_SKIN_ID)
      ? st.ownedSkins
      : [...st.ownedSkins, BEE_SKIN_ID];
    saveState({
      ...st,
      ownedSkins: owned,
      beeQuestionAnswered: true,
    });
    return {
      alreadyAnswered: false,
      unlockedBee: true,
      tempBannedUntilMs: st.tempBannedUntilMs,
      tempMutedUntilMs: st.tempMutedUntilMs,
    };
  }
  const banUntil = nowMs + BEE_BAN_DURATION_MS;
  const muteUntil = nowMs + BEE_MUTE_DURATION_MS;
  saveState({
    ...st,
    beeQuestionAnswered: true,
    tempBannedUntilMs: banUntil,
    tempMutedUntilMs: muteUntil,
  });
  return {
    alreadyAnswered: false,
    unlockedBee: false,
    tempBannedUntilMs: banUntil,
    tempMutedUntilMs: muteUntil,
  };
}

// --- Deterministic PRNG for crisp procedural textures ---
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawArmorSeamOverlay(ctx: CanvasRenderingContext2D, size: number, rnd: () => number): void {
  // Subtle rolled homogeneous armor (RHA) weld seams + panel bevel highlights
  const panels = 4;
  const step = size / panels;
  for (let i = 0; i < panels; i++) {
    const pos = i * step;
    // Soft ambient occlusion groove
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.lineWidth = Math.max(2, size * 0.006);
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, size);
    ctx.moveTo(0, pos);
    ctx.lineTo(size, pos);
    ctx.stroke();

    // Subtle sunlit top-left panel bevel edge
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.lineWidth = Math.max(1, size * 0.003);
    ctx.beginPath();
    ctx.moveTo(pos + 2, 0);
    ctx.lineTo(pos + 2, size);
    ctx.moveTo(0, pos + 2);
    ctx.lineTo(size, pos + 2);
    ctx.stroke();
  }

  // Subtle corner bolts / rivets on each armor plate
  for (let py = 0; py < panels; py++) {
    for (let px = 0; px < panels; px++) {
      const x0 = px * step;
      const y0 = py * step;
      const m = step * 0.09;
      const corners: Array<[number, number]> = [
        [x0 + m, y0 + m],
        [x0 + step - m, y0 + m],
        [x0 + m, y0 + step - m],
        [x0 + step - m, y0 + step - m],
      ];
      for (const [cx, cy] of corners) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        ctx.beginPath();
        ctx.arc(cx + 0.8, cy + 0.8, Math.max(1.5, size * 0.005), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(1.2, size * 0.0042), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Fine directional brushed steel & subtle depot weathering
  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.06)');
  g.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0.12)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < size * 1.4; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(x, y, 2 + rnd() * 3, 1);
  }
}

function drawPatternToCanvas(def: TankSkinDef, size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const [c0, c1, c2] = def.colors;
  const rnd = mulberry32(def.seed * 997 + 13);

  ctx.fillStyle = c0;
  ctx.fillRect(0, 0, size, size);

  if (def.pattern === 'bee') {
    const angle = ((def.angleDeg ?? -32) * Math.PI) / 180;
    const stripeW = size * 0.13;
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate(angle);
    const span = size * 2;
    for (let x = -span; x < span; x += stripeW * 2) {
      ctx.fillStyle = c1;
      ctx.fillRect(x, -span, stripeW, span * 2);
      ctx.fillStyle = c2;
      ctx.fillRect(x - 3, -span, 3, span * 2);
      ctx.fillRect(x + stripeW, -span, 3, span * 2);
    }
    ctx.restore();
  } else if (def.pattern === 'stripes') {
    // Bold tactical dazzle/parade diagonal bands with crisp pinstripe accents
    const angle = ((def.angleDeg ?? -28) * Math.PI) / 180;
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate(angle);
    const span = size * 2;
    const step = size * 0.19;
    let i = 0;
    for (let x = -span; x < span; x += step) {
      const mod = i % 3;
      if (mod === 1) {
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(x - 3, -span, step * 0.62 + 6, span * 2);
        ctx.fillStyle = c1;
        ctx.fillRect(x, -span, step * 0.62, span * 2);
      } else if (mod === 2) {
        ctx.fillStyle = 'rgba(0,0,0,0.15)';
        ctx.fillRect(x - 2, -span, step * 0.36 + 4, span * 2);
        ctx.fillStyle = c2;
        ctx.fillRect(x, -span, step * 0.36, span * 2);
      }
      i++;
    }
    ctx.restore();
    drawArmorSeamOverlay(ctx, size, rnd);
  } else if (def.pattern === 'splinter') {
    // Crisp Scandinavian/NATO angular geometric splinter shards with drop edge contrast
    for (let i = 0; i < 16; i++) {
      const col = i % 2 === 0 ? c1 : c2;
      const cx = rnd() * size;
      const cy = rnd() * size;
      const r = size * (0.22 + rnd() * 0.30);
      const sides = 3 + (i % 2);
      const pts: Array<[number, number]> = [];
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2 + rnd() * 0.7;
        const rr = r * (0.72 + rnd() * 0.45);
        pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
      }
      // Subtle painted border shadow for razor-sharp splinter look
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.beginPath();
      pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x + 2, y + 2) : ctx.lineTo(x + 2, y + 2)));
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = col;
      ctx.beginPath();
      pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.closePath();
      ctx.fill();
    }
    drawArmorSeamOverlay(ctx, size, rnd);
  } else if (def.pattern === 'digital') {
    // Multi-scale crisp tactical MARPAT/EMR digital clusters
    const cells = 10;
    const cw = size / cells;
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        const n = rnd();
        if (n < 0.34) {
          ctx.fillStyle = c1;
          ctx.fillRect(x * cw, y * cw, cw + 0.6, cw + 0.6);
          if (rnd() < 0.45) {
            ctx.fillRect((x + 1) * cw, y * cw, cw * 0.5, cw * 0.5);
          }
        } else if (n < 0.58) {
          ctx.fillStyle = c2;
          ctx.fillRect(x * cw, y * cw, cw + 0.6, cw + 0.6);
        }
      }
    }
    // Fine secondary pixel clusters
    const fine = 20;
    const fw = size / fine;
    for (let i = 0; i < 65; i++) {
      const fx = Math.floor(rnd() * fine) * fw;
      const fy = Math.floor(rnd() * fine) * fw;
      ctx.fillStyle = i % 2 === 0 ? c1 : c2;
      ctx.fillRect(fx, fy, fw + 0.5, fw + 0.5);
    }
    drawArmorSeamOverlay(ctx, size, rnd);
  } else if (def.pattern === 'urban') {
    // Layered geometric Berlin/architectural urban blocks with concrete depth
    const block = size / 6;
    for (let y = 0; y < 6; y++) {
      for (let x = 0; x < 6; x++) {
        const v = rnd();
        if (v < 0.36) ctx.fillStyle = c1;
        else if (v < 0.62) ctx.fillStyle = c2;
        else continue;
        const w = block * (v < 0.2 ? 2 : 1.15);
        const h = block * (v > 0.42 ? 1.55 : 0.95);
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.fillRect(x * block + 2, y * block + 2, w, h);
        ctx.fillStyle = v < 0.36 ? c1 : c2;
        ctx.fillRect(x * block, y * block, w, h);
      }
    }
    drawArmorSeamOverlay(ctx, size, rnd);
  } else if (def.pattern === 'desert') {
    // Rich layered dune/rock strata curves with warm highlight edges
    for (let i = 0; i < 6; i++) {
      const baseY = (i / 6) * size;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, baseY);
      const phase = rnd() * Math.PI * 2;
      for (let x = 0; x <= size; x += size / 12) {
        const wave = Math.sin((x / size) * Math.PI * 2 + phase) * (size * 0.085);
        ctx.lineTo(x, baseY + wave);
      }
      ctx.lineTo(size, baseY + size * 0.22);
      ctx.lineTo(0, baseY + size * 0.22);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? c1 : c2;
      ctx.globalAlpha = 0.86;
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    drawArmorSeamOverlay(ctx, size, rnd);
  } else {
    // Rich NATO/Soviet broad multi-layer woodland patches (clean large scale!)
    for (let i = 0; i < 14; i++) {
      const x = rnd() * size;
      const y = rnd() * size;
      const rx = size * (0.14 + rnd() * 0.22);
      const ry = size * (0.10 + rnd() * 0.16);
      const rot = rnd() * Math.PI;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.beginPath();
      ctx.ellipse(2, 2, rx + 2, ry + 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i % 2 === 0 ? c1 : c2;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    drawArmorSeamOverlay(ctx, size, rnd);
  }

  return canvas;
}

const textureCache = new Map<string, THREE.CanvasTexture>();
const previewCache = new Map<string, string>();

export function getSkinMaterialProps(skinId: string): { roughness: number; metalness: number } {
  const def = SKIN_MAP.get(skinId);
  if (!def || def.isDefault) return { roughness: 0.76, metalness: 0.22 };
  if (typeof def.roughness === 'number' && typeof def.metalness === 'number') {
    return { roughness: def.roughness, metalness: def.metalness };
  }
  if (def.pattern === 'bee') return { roughness: 0.44, metalness: 0.10 };
  if (def.pattern === 'stripes') return { roughness: 0.48, metalness: 0.30 };
  if (def.pattern === 'urban') return { roughness: 0.46, metalness: 0.36 };
  if (def.pattern === 'digital') return { roughness: 0.56, metalness: 0.28 };
  if (def.pattern === 'splinter') return { roughness: 0.62, metalness: 0.20 };
  if (def.pattern === 'desert') return { roughness: 0.70, metalness: 0.14 };
  return { roughness: 0.60, metalness: 0.24 };
}

export function getSkinTexture(skinId: string, maxAnisotropy = 4): THREE.CanvasTexture | null {
  if (skinId === DEFAULT_SKIN_ID) return null;
  const def = SKIN_MAP.get(skinId);
  if (!def || def.isDefault) return null;
  const cached = textureCache.get(skinId);
  if (cached) return cached;
  if (typeof document === 'undefined') return null;

  const canvas = drawPatternToCanvas(def, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  // Crucial UV fix: default camoTexture uses 0.35 — match world-space armor scale!
  const rep = def.repeat ?? (def.pattern === 'bee' ? 0.55 : def.pattern === 'stripes' ? 0.42 : 0.38);
  tex.repeat.set(rep, rep);
  tex.anisotropy = Math.max(1, Math.min(8, maxAnisotropy));
  tex.userData = { sharedSkin: true, skinId };
  tex.needsUpdate = true;
  textureCache.set(skinId, tex);
  return tex;
}

export function getSkinPreviewDataUrl(skinId: string): string {
  const cached = previewCache.get(skinId);
  if (cached) return cached;
  if (typeof document === 'undefined') return '';
  const def = getSkinDef(skinId);
  const canvas = drawPatternToCanvas(def, 96);
  const url = canvas.toDataURL('image/png');
  previewCache.set(skinId, url);
  return url;
}

export function disposeAllSkinTextures(): void {
  for (const tex of textureCache.values()) {
    tex.dispose();
  }
  textureCache.clear();
}
