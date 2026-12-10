exports.index = (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.redirect('/home');
};
