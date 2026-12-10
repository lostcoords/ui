# DocsStress's pages: COPIES copies of one example in a bare page, for the performance spec.
class StressController < ApplicationController
  layout "stress"

  def show
    @unit = DocsStress.find(params[:unit])
    raise ActionController::RoutingError, "Not found" unless @unit
  end
end
