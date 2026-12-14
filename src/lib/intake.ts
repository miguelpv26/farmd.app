/**
 * The daily vitamin D reference the result is measured against, from the European Food Safety
 * Authority: an adequate intake of 15 µg/day from 1 year, the same for both sexes and in
 * pregnancy (EFSA NDA Panel 2016). 1 µg = 40 IU.
 *
 * There is no upper limit here on purpose. EFSA's tolerable upper intake level (100 µg/day from
 * 11 years, EFSA NDA Panel 2023) is about swallowing vitamin D. The skin cannot overdose: with
 * more sun, previtamin D3 turns into inactive products instead of more vitamin D.
 */

export const IU_PER_MICROGRAM = 40;

/** Adequate intake, IU/day. */
export const ADEQUATE_INTAKE_IU = 15 * IU_PER_MICROGRAM;

export const toMicrograms = (iu: number) => iu / IU_PER_MICROGRAM;
