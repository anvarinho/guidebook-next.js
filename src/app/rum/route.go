// Real-user beacon (Next 16.5 Go Route Handler, experimental.goRoutes). Browsers that
// execute JavaScript POST here once per page view, so nginx's JSON access log can count
// real visitors apart from crawlers and scripts that only fetch HTML. The response
// carries nginx's gb_vid cookie, and the Referer header is the page that was viewed.
// Nothing is stored by the app itself. Same behavior as the former route.ts.
package route

import "net/http"

func POST(w http.ResponseWriter, r *http.Request) {
	if site := r.Header.Get("Sec-Fetch-Site"); site != "" && site != "same-origin" {
		w.WriteHeader(http.StatusForbidden)
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(http.StatusNoContent)
}
