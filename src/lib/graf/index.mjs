// Grafik seti: biçim kaydı ve tek giriş noktası.
import { validerGraf } from './sema.mjs';
import * as avvik from './former/avvik.mjs';
import * as flate from './former/flate.mjs';
import * as helning from './former/helning.mjs';
import * as linje from './former/linje.mjs';
import * as manual from './former/manual.mjs';
import * as maler from './former/maler.mjs';
import * as prikksoyle from './former/prikksoyle.mjs';
import * as rangering from './former/rangering.mjs';
import * as rutenett from './former/rutenett.mjs';
import * as smultring from './former/smultring.mjs';
import * as soyle from './former/soyle.mjs';
import * as baand from './former/baand.mjs';
import * as spenn from './former/spenn.mjs';
import * as stablet from './former/stablet.mjs';
import * as gruppert from './former/gruppert.mjs';
import * as stabletflate from './former/stabletflate.mjs';
import * as fremdrift from './former/fremdrift.mjs';
import * as fossefall from './former/fossefall.mjs';
import * as varmekart from './former/varmekart.mjs';
import * as stripe from './former/stripe.mjs';
import * as flyt from './former/flyt.mjs';
import * as tre from './former/tre.mjs';
import * as kombi from './former/kombi.mjs';
import * as spredning from './former/spredning.mjs';
import * as radial from './former/radial.mjs';
import * as smaa from './former/smaa.mjs';
import * as nokkeltall from './former/nokkeltall.mjs';
import * as minitabell from './former/minitabell.mjs';
import * as bidrag from './former/bidrag.mjs';
import * as kuler from './former/kuler.mjs';
import * as malsoyle from './former/malsoyle.mjs';
import * as andelsstripe from './former/andelsstripe.mjs';
import * as stigning from './former/stigning.mjs';
import * as plassering from './former/plassering.mjs';
import * as sesong from './former/sesong.mjs';
import { NYE } from './former/nye.mjs';

/** @type {Record<string, { tegn: (d: import('./sema.mjs').GrafData, o?: { id?: string, bred?: boolean }) => import('./sema.mjs').Tegning }>} */
export const FORMER = { linje, flate, soyle, avvik, rangering, smultring, maler, rutenett, prikksoyle, helning, manual, baand, spenn, stablet, gruppert, stabletflate, fremdrift, fossefall, varmekart, stripe, flyt, tre, kombi, spredning, radial, smaa, nokkeltall, minitabell, bidrag, kuler, malsoyle, andelsstripe, stigning, plassering, sesong, ...NYE };

/** @param {import('./sema.mjs').GrafData} d @param {{ id?: string, bred?: boolean }} [o] */
export function tegnGraf(d, o = {}) {
  const hatalar = validerGraf(d);
  if (hatalar.length) throw new Error(`Graf "${d?.tittel ?? '?'}": ${hatalar.join('; ')}`);
  return FORMER[d.form].tegn(d, o);
}

let teller = 0;
/** Sayfa içinde benzersiz SVG kimliği (gradyan vb. için). */
export function nyId() {
  teller += 1;
  return `g${teller}`;
}
