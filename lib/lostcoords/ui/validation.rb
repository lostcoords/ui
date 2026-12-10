module Lostcoords::Ui
  # Live validation's server half. A form rendered with lc_form_with(validate: true) sends itself
  # as a person leaves a field it changed, with X-Lc-Validate naming the fields that changed and
  # X-Lc-Touched every field the person has changed so far. The action validates, renders the form
  # again without saving, and the kit's form builder shows errors only for the touched fields:
  #
  #   def create
  #     @project = Project.new(project_params)
  #     return render :new, status: :unprocessable_content if lc_validating?(@project) || !@project.save
  #
  #     redirect_to @project
  #   end
  #
  # The engine includes it in every controller and makes both methods view helpers.
  module Validation
    VALIDATE_HEADER = "X-Lc-Validate"
    TOUCHED_HEADER = "X-Lc-Touched"

    def self.included(base)
      base.helper_method :lc_validating?, :lc_touched_fields if base.respond_to?(:helper_method)
    end

    # Whether this request only validates: render the form again and save nothing. The records
    # given are validated first, so the form has their errors to show.
    def lc_validating?(*records)
      return false unless request&.headers&.key?(VALIDATE_HEADER)

      records.each(&:valid?)
      true
    end

    # The names of the fields the person has changed, as the form names them ("project[name]").
    # Empty unless the request validates.
    def lc_touched_fields
      return [] unless lc_validating?

      @lc_touched_fields ||= [ VALIDATE_HEADER, TOUCHED_HEADER ].flat_map { |header| request.headers[header].to_s.split }
        .map { |name| Rack::Utils.unescape_path(name) }.uniq
    end
  end
end
