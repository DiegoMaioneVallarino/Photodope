// Product selection at the root; neither product imports the other.
if (new URLSearchParams(window.location.search).get('motion-host') === '1') {
  void import('@graphics/motion-host');
} else {
  void import('@photodope/desktop');
}
