/** Who runs the place: the little word next to a nick. */
export const Staff = ({ who }: { who: { isAdmin: boolean; isModerator: boolean } }) => (
  <>
    {who.isAdmin && <i className="wp9-staff">Admin</i>}
    {who.isModerator && !who.isAdmin && <i className="wp9-staff mod">Mod</i>}
  </>
)
