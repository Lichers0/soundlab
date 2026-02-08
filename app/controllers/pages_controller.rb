class PagesController < ApplicationController
  def home
    render inertia: "Home"
  end

  def mic_test
    render inertia: "MicTest"
  end
end
