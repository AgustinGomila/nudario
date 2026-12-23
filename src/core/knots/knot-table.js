/**
 * knot-table.js — Los nudos primos de nueve y diez cruces, y los enlaces primos de ocho y nueve.
 *
 * De cada uno, su código (diagram-code.js) y, si se conoce, su notación de Conway. El código es el primero entre todos
 * los que se pueden escribir para ese diagrama: con menos mayúsculas y, a igualdad, por orden alfabético.
 *
 * Lo que viene de las tablas publicadas es solo qué nudo lleva cada número: el orden es el de Rolfsen, sin el que Perko
 * encontró repetido.
 * `tests/encyclopedia.test.js` comprueba que estén todos, sin repetir, y que cada notación sea la de su código.
 */

/** Por cantidad de cuerdas y de cruces. */
export const CODED = Object.freeze({
    1: {
        9: [
            'efghiabcd 9', 'bfihgaedc 72', 'dfghiabce 63', 'cfgihabed 54', 'cfgihbaed 513', 'bfghiaecd 522',
            'bfhigaedc 342', 'bdgaihcfe 2412', 'cfghiabed 423', 'dfghiacbe 333', 'beghfaicd 4122', 'behgaidcf 4212',
            'cfghibaed 3213', 'befhgaidc 41112', 'bdgeaihcf 2322', 'bfhigadec 3,3,2+', 'befghacid 21312',
            'bfghiaedc 3222', 'bdegaihcf 23112', 'beghaidcf 31212', 'beghfaidc 31122', 'bdegahicf 211,3,2',
            'befhadicg 22122', 'bdgahicfe 3,21,2+', 'bdfahcieg 22,21,2', 'befghaidc 311112', 'befgaihcd 212112',
            'bdfahgcie 21,21,2+', 'cegibhdaf .2.20.2', 'bdegahcif 211,21,2', 'befgaihdc 2111112', 'bdfgahiec .21.20',
            'bdgfahiec .21.2', 'cdehgibaf 8*20', 'dfhgibace 3,3,3', 'bdgeahicf 22,3,2', 'begfhacid 3,21,21',
            'cegibhadf .2.2.2', 'cegihadbf 2:2:20', 'chgfbaied 9*', 'cegfhaibd 20:20:20', 'BDEgAhicf 22,3,-2',
            'bdegaHcIF 211,3,-2', 'bdfaGHcIE 22,21,-2', 'bdeGahCif 211,21,-2', 'begfHacID 3,3,-3', 'cdehgIbaF 8*-20',
            'beGFhaCid 21,21,-3', 'CegFhaIbd -20:-20:-20',
        ],
        10: [
            'bfjihgaedc 82', 'bfghijacde 712', 'cgfjihbaed 64', 'cfgjihbaed 613', 'bfghiajcde 6112', 'bfhijgaecd 532',
            'bfgihjaedc 5212', 'cgfhijbade 514', 'cfghijbade 5113', 'bfgihajedc 51112', 'cgfijhbaed 433',
            'beghajicdf 4312', 'beihfajdcg 4222', 'befhiajcdg 42112', 'bfhigaejcd 4132', 'cgfhijbaed 4123',
            'cfghiabjde 4114', 'bfgihaejdc 41122', 'cfghiabjed 41113', 'bfijhgaedc 352', 'bfghijaced 3412',
            'cfgijhbaed 3313', 'bfghiajced 33112', 'bfhijgaedc 3232', 'bfghijaedc 32212', 'cfghijbaed 32113',
            'bfghiajedc 321112', 'beghajidcf 31312', 'behifajdcg 31222', 'befhiajdcg 312112', 'bfhigaejdc 31132',
            'bfghiaejdc 311122', 'cfghibajed 311113', 'bdgajihcfe 2512', 'bdheajicgf 2422', 'bdehajicgf 24112',
            'behfadjicg 2332', 'befhadjicg 23122', 'befgiacjdh 22312', 'befhajcidg 222112', 'befhjadicg 221212',
            'befhajdicg 2211112', 'behgajdicf 212212', 'befhgajidc 2121112', 'befghajidc 21111112',
            'cdgahijbef 5,3,2', 'bdgahijcef 5,21,2', 'cdgahibjef 41,3,2', 'bdgahicjef 41,21,2', 'cdgahijbfe 32,3,2',
            'bdgahijcfe 32,21,2', 'cdgahibjfe 311,3,2', 'bdgahicjfe 311,21,2', 'behfadijcg 23,3,2',
            'bdfahcjieg 23,21,2', 'befhadijcg 221,3,2', 'bdfagicjeh 221,21,2', 'bdgeaicjfh 22,22,2',
            'bdegaicjfh 22,211,2', 'bdegahicjf 211,211,2', 'dehgaijcbf 4,3,3', 'beghaijcdf 4,3,21',
            'behgaidcjf 4,21,21', 'deghaijcbf 31,3,3', 'beghaijdcf 31,3,21', 'beghaidcjf 31,21,21',
            'begfiacjdh 22,3,21', 'bfhgiajced 211,3,3', 'begfiahcjd 211,21,21', 'bdheaijcgf 22,3,2+',
            'bdfaigcjeh 22,21,2+', 'bdehaijcgf 211,3,2+', 'bdegaihcjf 211,21,2+', 'bfghjiadce 3,3,21+',
            'befgiahcjd 21,21,21+', 'bfijghaedc 3,3,2++', 'bdgaijhcfe 3,21,2++', 'bdgaihcfje 21,21,2++',
            'cdfahbijeg (3,2)(3,2)', 'bdfahcijeg (3,2)(21,2)', 'bdfahciejg (21,2)(21,2)', 'cdghbijaef .4.2',
            'cdhgbijafe .31.20', 'behgadijfc .22.2', 'cdhgbijaef .4.20', 'cdghbijafe .31.2', 'beghadijfc .22.20',
            'bdfgahjiec .21.21', 'bdgfahjiec .21.210', 'cegahjidbf .3.2.2', 'cejghibdaf .3.2.20',
            'begiahdjfc .21.2.20', 'cehjgbiafd .3.20.2', 'cegahijdbf .30.2.2', 'begiahjdfc .210.2.2',
            'bdifahjceg .2.21.2', 'bdfiahjceg .2.210.2', 'cegiahjbdf .2.2.2.20', 'ceigahjdbf .2.2.20.20',
            'ceighbjdaf 3:2:2', 'begiahcjdf 21:2:2', 'cegihbjadf 3:2:20', 'ceihgbjdaf 30:2:2', 'chfgibjade 3:20:20',
            'bfhjiadceg 21:20:20', 'ceghibjadf 30:2:20', 'bfhgiadjec 210:2:20', 'chfgibjaed 30:20:20',
            'ceghaibjdf 2.2.2.2', 'cehjgaibdf 2.2.2.20', 'cehgaidjbf 2.2.20.2', 'cdeghijabf 8*3', 'begfahijdc 8*21',
            'cdeghjiabf 8*30', 'ceghbiajfd 8*20.20', 'chigabjdef 8*2:2', 'cehgibjafd 8*2:20', 'cdighbjaef 8*2:.2',
            'cdgihbjeaf 8*2:.20', 'ceifbhjdag 8*20::20', 'cefjihdabg 9*20', 'cefgihjabd 9*.20', 'defghijabc 10*',
            'BDgAhijcef 5,3,-2', 'bdgaHIcJEF 5,21,-2', 'BDgAhicjef 41,3,-2', 'bdGahiCjef 41,21,-2',
            'BDgAhijcfe 32,3,-2', 'bdgaHIcJFE 32,21,-2', 'BDgAhicjfe 311,3,-2', 'bdGahiCjfe 311,21,-2',
            'bejgaHdIFc 23,3,-2', 'bdfaGIcJEH 23,21,-2', 'bejgacIdFH 221,3,-2', 'bdFagiCjeh 221,21,-2',
            'bdjgaIcEFH 22,22,-2', 'bdegaHIcJF 22,211,-2', 'bdeGahiCjf 211,211,-2', 'BEghAijcdf 4,3,-21',
            'beGHaijDCf 4,3,-3', 'beGHaiDCjf 4,21,-3', 'BEghAijdcf 31,3,-21', 'beghaIdcJF 31,3,-3',
            'beghaIJdcF 31,21,-3', 'BDfiAhjceg 22,3,-21', 'BDifAhjceg 22,21,-3', 'beGfahiJdC 211,3,-3',
            'BDfAhcijeg (3,2)(3,-2)', 'bdFahCijeg (3,2)(21,-2)', 'bdfahcIeJG (21,2)(3,-2)',
            'bdfaHciEjg (21,2)(21,-2)', 'cdfaHbIJEG (3,2)-(3,2)', 'bdfaHcIJEG (3,2)-(21,2)',
            'bdfaHcIEJG (21,2)-(21,2)', 'ceghibJadF -3:2:2', 'bfhGiaDjec -3:2:20', 'cEIgAHjdBf -3:20:20',
            'CehGaiDJbf -30:2:2', 'cdeghIJabF -30:2:20', 'BFhgiAdjec -30:20:20', 'bfHgIadJEC 3:-20:-20',
            'cegihbJadF -30:-20:-20', 'cdeghJIabF 8*-30', 'cEfgiHjaBd 8*2:-20', 'cdgihbJeaF 8*2:.-20',
        ],
    },
    2: {
        8: [
            'efgh|dabc 8', 'efgh|adbc 53', 'bfegh|acd 422', 'efgh|adcb 323', 'bfegh|adc 3122', 'bgfehc|ad 242',
            'bfghc|ead 21212', 'bfghc|aed 211112', 'bdfgah|ce 22,2,2', 'bdegah|cf 211,2,2', 'bgefhc|ad 3,2,2+',
            'bdgafh|ce 21,2,2+', 'bdghac|ef', 'cegfbh|ad', 'bdgHaC|eF 22,2,-2', 'bdgHaC|Ef 211,2,-2',
        ],
        9: [
            'bfghi|eacd 612', 'bfghi|aecd 5112', 'bgfhic|ead 432', 'cfgih|abed 414', 'cfghi|abed 4113',
            'bfghi|dace 3312', 'bfghi|aedc 32112', 'bgfhic|aed 3132', 'cfghi|baed 31113', 'bhgfidc|ae 252',
            'bgehci|fad 22212', 'bgehci|afd 221112', 'defhabi|cg 5,2,2', 'cefhabi|dg 41,2,2', 'chfgaid|be 32,2,2',
            'cefhbai|dg 311,2,2', 'beghaic|df 23,2,2', 'beghaci|df 221,2,2', 'cdgahi|fbe 4,3,2', 'bdgahi|fce 4,21,2',
            'cdgahi|bfe 31,3,2', 'bdgahi|ecf 31,21,2', 'bfhgi|dace 21,3,3', 'bgdhfi|eac 21,21,21',
            'bdghaie|cf 22,2,2+', 'bdhgaie|cf 211,2,2+', 'bhgficd|ae', 'bdhagie|cf', 'cdfahbi|eg', 'bdfahci|eg',
            'defgahi|bc', 'cefghid|ab', 'begfahi|cd', 'cdfghi|abe', 'cdfghi|bae', 'cehgibd|af', 'defghbi|ac',
            'behfaic|dg', 'cegahi|fdb', 'cgehai|bdf', 'cfhgi|bdae', 'cdeghi|fab', 'deFgahI|Bc 5,2,-2',
            'deFgahI|bC 41,2,-2', 'cEfghId|Ab 32,2,-2', 'cEfgHid|Ab 311,2,-2', 'CeFGhiD|ab 23,2,-2',
            'begFaHi|cD 221,2,-2', 'cDgHiB|eFa 4,3,-2', 'cDghIB|Efa 4,21,-2', 'cDegHi|fAb 31,3,-2',
            'cDgHBi|fAe 31,21,-2', 'BFhgi|dAce 3,3,-21', 'cdeghI|Fab 21,3,-3', 'dEFhiBC|ag', 'BEGfAhi|cd',
            'BDfAhci|eg', 'bdFahCi|eg', 'cdfaHbI|EG', 'bdfaHcI|EG', 'cfhGI|bDaE',
        ],
    },
    3: {
        8: [
            'deg|cah|bf 4,2,2', 'deg|ach|bf 31,2,2', 'bedg|ah|cf', 'egfh|ac|bd', 'def|cgh|ab', 'deg|chb|af',
            'deF|gaH|bC 4,2,-2', 'deF|gaH|Bc 31,2,-2', 'dEF|ghB|ac', 'eGfH|ac|BD',
        ],
        9: [
            'befh|dai|cg 212,2,2', 'befh|cai|dg 2111,2,2', 'cdfah|bi|eg 3,2,2,2', 'bdfah|ci|eg 21,2,2,2',
            'bhef|icd|ag 4,2,2+', 'bhef|dci|ag 31,2,2+', 'bfehc|ai|dg', 'ehfi|agc|bd', 'cfhgi|ad|be', 'befg|hai|cd',
            'behf|aic|dg', 'cfhig|bd|ae', 'befG|haI|cD 212,2,-2', 'befG|haI|Cd 2111,2,-2', 'BDfAh|ci|eg 3,2,2,-2',
            'bdfah|cI|eG 21,2,2,-2', 'bdFaH|Ci|Eg 3,2,-2,-2', 'BEFg|hAi|cd', 'eHfI|agc|BD', 'cfhiG|bD|ae',
            'cFhiG|BD|ae',
        ],
    },
    4: {
        8: [
            'ce|ag|bh|df 2,2,2,2', 'ce|ag|bH|dF 2,2,2,-2', 'cE|aG|Bh|Df 2,2,-2,-2',
        ],
        9: [
            'bdf|ah|ci|eg 2,2,2,2+',
        ],
    },
});
