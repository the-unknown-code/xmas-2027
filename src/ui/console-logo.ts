/** For whoever opens the console: a snow globe drawn in characters, and a word from Santa under it. Printed once, at load. */
const GLOBE = String.raw`
                      _.-~~~~~~-._
                 _.-~'.          *'~-._
              .-'*          *         .'-.
            .'        *    / \      *     '.
           /       .      / * \       .     \
          /      *       /_.  _\        *    \
         ;    *     .   / .  * \     .     *  ;
         |  .    *      /__._.__\        .    |
         |    *     .  / *  .  * \    *       |
         |  .    *    /_._____.__\      .     |
         ;                 |_|                ;
          \  ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ /
           \   ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~  /
            '.   ~~~~~~~~~~~~~~~~~~~~~~   .'
              '-._                    _.-'
          __________'~~--......--~~'__________
         /____________________________________\
         |::::::::::::::::::::::::::::::::::::|
         |::::::::  S N O W R E E L  :::::::::|
         |::::::::::::::::::::::::::::::::::::|
         |____________________________________|
          \__________________________________/

            HO HO, No hints in here my friend
`

export function consoleLogo() {
  try {
    console.log(`%c${GLOBE}`, 'font: 12px/1.15 ui-monospace, Menlo, monospace; color: #e3b04b;')
  } catch { /* a console that cannot style: nothing */ }
}
